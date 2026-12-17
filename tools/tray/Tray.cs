using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Management;
using System.Net;
using System.Net.NetworkInformation;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

internal sealed class Tray : ApplicationContext {
    const string Url = "http://127.0.0.1:5180/";
    const string Title = "Snap2Space";
    static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    readonly NotifyIcon icon = new NotifyIcon();
    readonly ContextMenuStrip menu = new ContextMenuStrip();
    readonly ToolStripMenuItem state = new ToolStripMenuItem();
    readonly ToolStripMenuItem start = new ToolStripMenuItem("启动服务");
    readonly ToolStripMenuItem stop = new ToolStripMenuItem("停止服务");
    readonly ToolStripMenuItem open = new ToolStripMenuItem("打开网页");
    readonly ToolStripMenuItem quit = new ToolStripMenuItem();
    readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
    readonly EventWaitHandle activate = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\Snap2Space.Open.5180");
    readonly Icon logo = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    Process child;
    DateTime deadline;
    bool checking, launching, autoOpen, exiting;
    volatile string detail = "";

    [STAThread]
    static void Main(string[] args) {
        bool first;
        using (var guard = new Mutex(true, @"Local\Snap2Space.Tray.5180", out first)) {
            Application.EnableVisualStyles();
            if (!first) {
                using (var signal = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\Snap2Space.Open.5180"))
                    signal.Set();
                return;
            }
            Directory.SetCurrentDirectory(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData));
            using (var tray = new Tray(Array.IndexOf(args, "--no-open") < 0)) {
                try { Application.Run(tray); }
                finally { tray.Cleanup(); }
            }
        }
    }

    static void Browse() {
        try { Process.Start(new ProcessStartInfo(Url) { UseShellExecute = true }); }
        catch { MessageBox.Show("请在浏览器中打开 " + Url, Title); }
    }

    // 1 = our page, 0 = no listener, -1 = another service or unverified.
    internal static int Probe() {
        try {
            // On Windows an unused localhost port can time out before HTTP
            // reports ConnectFailure. Only probe HTTP when a listener exists.
            var listeners = IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners();
            if (!Array.Exists(listeners, endpoint => endpoint.Port == 5180 &&
                (endpoint.Address.Equals(IPAddress.Loopback) || endpoint.Address.Equals(IPAddress.Any) ||
                 endpoint.Address.Equals(IPAddress.IPv6Any) || endpoint.Address.Equals(IPAddress.Loopback.MapToIPv6()))))
                return 0;
            var req = (HttpWebRequest)WebRequest.Create(Url);
            req.Proxy = null;
            req.Timeout = req.ReadWriteTimeout = 1600;
            req.AllowAutoRedirect = false;
            req.KeepAlive = false;
            using (var resp = req.GetResponse())
            using (var reader = new StreamReader(resp.GetResponseStream())) {
                var text = reader.ReadToEnd();
                return text.Contains("<title>Snap2Space") && text.Contains("/src/main.tsx") ? 1 : -1;
            }
        } catch (WebException e) { return e.Status == WebExceptionStatus.ConnectFailure ? 0 : -1; }
        catch { return -1; }
    }

    Tray(bool showPage) {
        autoOpen = showPage;
        state.Enabled = false;
        menu.Items.AddRange(new ToolStripItem[] { state, new ToolStripSeparator(), open, start, stop });
        menu.Items.Add("复制网址", null, delegate {
            try { Clipboard.SetText(Url); } catch { Notify(Url); }
        });
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(quit);
        open.Click += delegate { Browse(); };
        start.Click += delegate { Check(true); };
        stop.Click += delegate { Stop(); };
        quit.Click += delegate { exiting = true; ExitThread(); };
        icon.DoubleClick += delegate { activate.Set(); };
        icon.ContextMenuStrip = menu;
        Display("正在检查", false, false);
        icon.Visible = true;
        timer.Interval = 400;
        int ticks = 0;
        timer.Tick += delegate {
            if (checking) return;
            if (activate.WaitOne(0)) {
                autoOpen = true;
                Check(true);
            } else if (launching || ++ticks >= 6) {
                ticks = 0;
                Check(false);
            }
        };
        timer.Start();
        // Start after the WinForms message loop is ready.
        EventHandler initial = null;
        initial = delegate { Application.Idle -= initial; Check(true); };
        Application.Idle += initial;
    }

    void Display(string label, bool running, bool idle) {
        icon.Text = Title + " · " + label;
        state.Text = label + "  ·  5180";
        icon.Icon = running ? logo : idle ? SystemIcons.Application : SystemIcons.Information;
        open.Enabled = running;
        start.Enabled = idle;
        stop.Enabled = running || child != null;
        quit.Text = child == null ? "退出托盘" : "停止服务并退出";
    }

    void Notify(string text) {
        icon.ShowBalloonTip(4000, Title, text, ToolTipIcon.Info);
    }

    async void Check(bool launch) {
        if (checking || exiting) return;
        checking = true;
        try {
            int result = await Task.Run(() => Probe());
            if (exiting) return;
            if (child != null && child.HasExited) {
                child.Dispose();
                child = null;
                launching = false;
                if (!launch) autoOpen = false;
                Notify("服务进程已退出。" + detail);
            }
            if (result == 1) {
                launching = false;
                Display(child == null ? "运行中（外部启动）" : "运行中", true, false);
                if (autoOpen) { autoOpen = false; Browse(); }
            } else if (launching && DateTime.UtcNow < deadline) {
                Display("启动中", false, false);
            } else if (child != null) {
                Display("服务未响应", false, false);
            } else if (result < 0) {
                Display("端口占用或响应异常", false, false);
                if (launch) {
                    autoOpen = false;
                    Notify("5180 已有监听但网页未通过验证，请检查端口或稍后重试。");
                }
            } else if (launch) {
                StartNode();
            } else Display("已停止", false, true);
        } catch (Exception e) {
            Display("启动失败", false, child == null);
            MessageBox.Show(e.Message, Title);
        } finally { checking = false; }
    }

    void StartNode() {
        if (!File.Exists(Path.Combine(Root, "node_modules/vite/bin/vite.js")))
            throw new Exception("缺少依赖，请先在 Snap2Space 目录执行 npm ci。");
        if (!File.Exists(Path.Combine(Root, "tools/tray/server.mjs")))
            throw new Exception("请把 Snap2Space.exe 放在项目源码根目录。");
        var info = new ProcessStartInfo("node.exe", "tools/tray/server.mjs") {
            WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardInput = true, RedirectStandardError = true, RedirectStandardOutput = true
        };
        detail = "";
        var proc = new Process { StartInfo = info };
        proc.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e) {
            if (!String.IsNullOrWhiteSpace(e.Data) && detail.Length == 0)
                detail = e.Data.Substring(0, Math.Min(180, e.Data.Length));
        };
        proc.Start();
        child = proc;
        proc.BeginErrorReadLine();
        proc.BeginOutputReadLine();
        launching = true;
        deadline = DateTime.UtcNow.AddSeconds(25);
        Display("启动中", false, false);
    }

    // Only offer manual takeover of a legacy local Vite command on our port.
    internal static Process Legacy() {
        var info = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "netstat.exe"), "-ano -p tcp") {
            UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true
        };
        string output;
        using (var net = Process.Start(info)) output = net.StandardOutput.ReadToEnd();
        var m = Regex.Match(output, @"(?m)^\s*TCP\s+127\.0\.0\.1:5180\s+0\.0\.0\.0:0\s+\S+\s+(\d+)\s*$");
        if (!m.Success) return null;
        int pid = int.Parse(m.Groups[1].Value);
        var proc = Process.GetProcessById(pid);
        using (var wmi = new ManagementObject("Win32_Process.Handle='" + pid + "'")) {
            var cmd = Convert.ToString(wmi["CommandLine"]).Replace('\\','/');
            if (proc.ProcessName == "node" && cmd.Contains("vite/bin/vite.js") &&
                Regex.IsMatch(cmd, @"--port\s+5180(\s|$)") && Probe() == 1) return proc;
        }
        proc.Dispose();
        return null;
    }

    void Stop() {
        try {
            if (child != null) StopChild();
            else using (var other = Legacy()) {
                if (other == null) throw new Exception("无法确认外部服务身份，请在原启动窗口按 Ctrl+C。");
                if (MessageBox.Show("将停止外部启动的 Snap2Space 服务（PID " + other.Id +
                    "）。请确认网页已同步并关闭。继续吗？", Title, MessageBoxButtons.YesNo,
                    MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return;
                using (var current = Legacy()) {
                    if (other.HasExited || current == null || other.Id != current.Id)
                        throw new Exception("服务已变化，操作取消。");
                    other.Kill();
                    other.WaitForExit(3000);
                }
            }
            autoOpen = false;
            Display("已停止", false, true);
        } catch (Exception e) { MessageBox.Show(e.Message, Title); }
    }

    void StopChild() {
        launching = false;
        if (child == null) return;
        if (!child.HasExited) {
            child.StandardInput.Close();
            if (!child.WaitForExit(3500) && !child.HasExited) {
                child.Kill();
                child.WaitForExit(1500);
            }
        }
        child.Dispose();
        child = null;
    }

    void Cleanup() {
        exiting = true;
        timer.Dispose();
        activate.Dispose();
        try { StopChild(); } finally {
            icon.Visible = false;
            icon.Dispose();
            menu.Dispose();
            logo.Dispose();
        }
    }
}
