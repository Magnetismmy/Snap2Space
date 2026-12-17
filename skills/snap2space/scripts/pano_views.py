"""Local panorama evidence packs. Requires Pillow. Pixel bounds follow EXIF rotation."""
import argparse, json, math, re
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw

def review_windows(points, w, h):
    """Local visual search hints only. Never move or merge user marks."""
    radius = max(1, round(min(w, h) * .01))
    checks = []
    for i, point in enumerate(points):
        x = point["x"]
        near = [j + 1 for j, other in enumerate(points)
                if j != i and abs(x - other["x"]) <= 2 * radius]
        ranges = {}
        outside = []
        for key, v in point.items():
            limit = w if key == "x" else h
            if not 0 <= v <= limit:
                outside.append(key)
                continue
            ranges[key] = [max(0, v - radius), min(limit, v + radius)]
        checks.append(dict(index=i+1, searchPx=ranges, outside=outside, nearby=near))
    return dict(radiusPx=radius, checks=checks)

def pack(path, out, overlap=.32, edge=1600, annotation=None):
    with Image.open(path) as raw:
        w0,h0=raw.size
        orient=raw.getexif().get(274,1)
        im=ImageOps.exif_transpose(raw).convert("RGB")
    w,h=im.size
    fields=dict(re.findall(rb'GPano:(\w+)="([^"]+)"',path.read_bytes()[:512000]))
    meta=dict(source=path.name,raw=[w0,h0],orientation=orient,upright=[w,h],
              gpano={k.decode():v.decode(errors='replace') for k,v in fields.items()},
              projection="unverified",independent_views=1,views=[])
    annotation=annotation or {"corners":[]}
    meta["panorama"]=annotation
    meta["cornersPx"]=[{k:round(v*(w if k=="x" else h),2) for k,v in pt.items()}
                       for pt in annotation["corners"]]
    meta["cornerReview"] = review_windows(meta["cornersPx"], w, h)
    folder=out/path.stem
    folder.mkdir(parents=True,exist_ok=True)
    width=min(w,h)
    n=1+math.ceil((w-width)/(width*(1-overlap)))
    sheet=Image.new("RGB",(320*min(3,n),360*math.ceil(n/3)),"#192327")
    for i in range(n):
        x=round((w-width)*i/max(1,n-1))
        tile=im.crop((x,0,x+width,h))
        tile.thumbnail((edge,edge),Image.Resampling.LANCZOS)
        name=f"v{i+1:02}.jpg"
        tile.save(folder/name,quality=94)
        meta["views"].append(dict(file=name,xyxy=[x,0,x+width,h],size=tile.size,
            corners=[dict(index=j+1,localX=round((p["x"]-x)*tile.width/width,2)) for j,p in enumerate(meta["cornersPx"]) if x<=p["x"]<x+width],
            overlap_previous_px=0 if not i else last-x))
        last=x+width
        tile.thumbnail((312,312))
        a,b=320*(i%3),360*(i//3)
        sheet.paste(tile,(a+4,b+4))
        ImageDraw.Draw(sheet).text((a+12,b+327),f"{i+1:02}    X  {x} - {last}",fill="white",font_size=16)
    sheet.save(folder/"index.jpg",quality=91)
    im.thumbnail((2400,1200))
    im.save(folder/"overview.jpg",quality=92)
    if meta["cornersPx"]:
        pad_x,pad_y=math.ceil(im.width*.08)+16,math.ceil(im.height*.08)+18
        marked=Image.new("RGB",(im.width+2*pad_x,im.height+2*pad_y),"#202524")
        marked.paste(im,(pad_x,pad_y))
        bands=ImageDraw.Draw(marked,"RGBA")
        for check in meta["cornerReview"]["checks"]:
            if "x" in check["searchPx"]:
                left,right=check["searchPx"]["x"]
                bands.rectangle((pad_x+left*im.width/w,pad_y,pad_x+right*im.width/w,pad_y+im.height),
                                fill=(255,165,45,52))
        pen=ImageDraw.Draw(marked)
        for j,q in enumerate(annotation["corners"]):
            x=pad_x+q["x"]*im.width
            a=pad_y+q.get("top",0)*im.height
            b=pad_y+q.get("bottom",1)*im.height
            pen.line((x,a,x,b),fill="#ff6426",width=4)
            pen.text((x,a-9),str(j+1),anchor="mm",font_size=16,fill="white",stroke_width=2,stroke_fill="black")
            for k,y in (("top",a),("bottom",b)):
                if k in q:
                    pen.ellipse((x-6,y-6,x+6,y+6),fill="#09e6ba",outline="black")
        marked.save(folder/"corners.jpg",quality=94)
    (folder/"views.json").write_text(json.dumps(meta,indent=2,ensure_ascii=False),encoding="utf8")
    print(path.name,w,h,n)

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("files",type=Path,nargs="*")
    p.add_argument("--scene",type=Path, help="Scene JSON path relative to project root")
    p.add_argument("--out",type=Path,required=True)
    p.add_argument("--overlap",type=float,default=.32)
    p.add_argument("--edge",type=int,default=1600)
    a=p.parse_args()
    if not 0<=a.overlap<=.85 or not 320<=a.edge<=8192:
        p.error("overlap 0..0.85, edge 320..8192")
    if len({f.stem.lower() for f in a.files})!=len(a.files):
        p.error("use distinct file stems")
    if a.scene:
        if a.files:
            p.error("choose --scene or image paths")
        scene=json.loads(a.scene.read_text(encoding="utf-8-sig"))
        assets=Path("assets").resolve()
        for src in scene["sources"]:
            if src["kind"]!="panorama":
                continue
            f=Path(src["file"]).resolve()
            if not f.is_relative_to(assets) or not f.is_file():
                p.error("invalid project image path")
            pack(f,a.out,a.overlap,a.edge,src.get("panorama"))
    elif a.files:
        for f in a.files:
            pack(f,a.out,a.overlap,a.edge)
    else:
        p.error("pass --scene or image paths")
