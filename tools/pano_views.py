"""Compatibility entry point for the standalone Snap2Space panorama splitter."""
from pathlib import Path
from runpy import run_path

if __name__ == "__main__":
    run_path(str(Path(__file__).resolve().parents[1] / "skills/snap2space/scripts/pano_views.py"),run_name="__main__")
