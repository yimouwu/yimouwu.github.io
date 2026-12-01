"""Check the published research tables, links and media from the repository root."""
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
NUMBER = re.compile(r"[+-]?\d+\.\d+")
# Row counts and ordered numeric-cell hashes from the two source PDFs.
TABLES = {
    "pose-tum-c3vd": (6, "9b04ec4d17be5a34dc191538bb45ee2acab3d6caa8929ea4212ad2dd7112e3e0"),
    "pose-tartanair": (13, "0a80238d41128c2d0b97f89460e7681f6f2dab2a96651afdc85fa22bc787f994"),
    "full-camera-ablation": (4, "6c4125320c93ed9c266f9dfd6b60fe7fea64ede03259f548648b48a928c6fc61"),
    "metric-tum-c3vd": (3, "6a55e5f634d3a5b563d4858dd2dd958713074859422bf018e5a8caff24891bed"),
    "metric-tartanair": (6, "731d46cc97cef840f48a8f41a775019e58860dfd916ef937ac253b0d6ab270ea"),
    "scale-comparison": (4, "e35ae5dfbb1430c773b41295c03def9dd043f95066fbee62f47e82bbf4361d73"),
    "prc-intervention": (20, "33805598fb3e8dfe5cd2fce62b3d0e7fbbe250ee39a4380b79b9e77b6c57bec9"),
    "prior-retention": (16, "1d965075bf7eeb5b88c019dd07cd5b954dfebf59efe65012cd8132263f9411e2"),
}
ROBO_DEMO = "assets/images/publication/RoboMemory/demo.mp4"
VIDEOS = {
    "vpggt/static/videos/factory-tartanair-v2.mp4": (61.77, False),
    "vpggt/static/videos/endoscopy-c3vd.mp4": (100.63, False),
    "assets/images/publication/omnipiano/featured-fur-elise.mp4": (18.0, True),
    ROBO_DEMO: (109.78, True),
}


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids = set()
        self.urls = set()
        self.videos = {}
        self.rows = {}
        self.table = None
        self.row = None
        self.cell = None
        self.feed(path.read_text())

    def handle_starttag(self, tag, pairs):
        attrs = dict(pairs)
        if "id" in attrs:
            assert attrs["id"] not in self.ids, attrs["id"]
            self.ids.add(attrs["id"])
        self.urls.update(attrs[key] for key in ("href", "src", "poster") if attrs.get(key))
        if tag == "video" and attrs.get("src"):
            self.videos[attrs["src"]] = attrs
        if tag == "table" and attrs.get("id") in TABLES:
            self.table = attrs["id"]
            self.rows[self.table] = []
        if self.table and tag == "tr":
            self.row = []
        if self.table and tag == "td":
            self.cell = []

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)

    def handle_endtag(self, tag):
        if self.table and tag == "td":
            self.row.extend(NUMBER.findall("".join(self.cell)))
            self.cell = None
        if self.table and tag == "tr" and self.row:
            self.rows[self.table].append(" ".join(self.row))
        if tag == "table":
            self.table = None


def check_tables(project):
    assert project.rows.keys() == TABLES.keys()
    for name, (count, digest) in TABLES.items():
        rows = project.rows[name]
        assert len(rows) == count, (name, len(rows), count)
        assert sha256("\n".join(rows).encode()).hexdigest() == digest, name


def check_assets(project, home):
    urls = project.urls | home.urls
    for expected in (
        "https://arxiv.org/abs/2610.05531v1",
        "https://github.com/yimouwu/vpggt",
        "https://arxiv.org/abs/2611.00243",
        "https://github.com/SAIL-Research-Lab/omnipiano",
        "https://sail-research-lab.github.io/omnipiano/",
        "vpggt/#demos",
        "https://github.com/TianxingChen/Embodied-AI-Guide",
        ROBO_DEMO,
    ):
        assert expected in urls, expected

    assert "CV/resume.pdf" in {urlsplit(url).path for url in home.urls}

    for name in project.urls:
        url = urlsplit(name)
        if url.scheme or url.netloc:
            continue
        local = unquote(url.path)
        target = (ROOT if local.startswith("/") else ROOT / "vpggt") / local.lstrip("/")
        assert target.exists(), name
        if not local and url.fragment:
            assert url.fragment in project.ids, name
        assert target.suffix.lower() not in {".mov", ".pdf"}, name
        if target.is_file():
            assert target.stat().st_size < 25 * 1024**2, name

    for name in home.urls:
        if name.startswith("assets/images/publication/omnipiano/"):
            assert (ROOT / name).is_file(), name

    for path, attrs in project.videos.items():
        assert f"vpggt/{path}" in VIDEOS, path
        assert {"controls", "muted", "playsinline", "poster"} <= attrs.keys(), path
        assert "autoplay" not in attrs and attrs.get("preload") == "none", path
    assert len(project.videos) == 2
    assert next(path for path in VIDEOS if "omnipiano" in path) in home.urls


def check_videos():
    for path, (duration, audio) in VIDEOS.items():
        file = ROOT / path
        assert file.stat().st_size < 25 * 1024**2, path
        info = json.loads(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(file)
        ]))
        codecs = [(s["codec_type"], s["codec_name"]) for s in info["streams"]]
        assert codecs == ([("video", "h264"), ("audio", "aac")] if audio else [("video", "h264")]), path
        assert abs(float(info["format"]["duration"]) - duration) < 0.15, path


def check_robomemory_intro():
    frames = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(ROOT / ROBO_DEMO),
        "-vf", r"select=eq(n\,0)+eq(n\,30)+eq(n\,53)+eq(n\,54),scale=64:36,format=gray",
        "-fps_mode", "passthrough", "-frames:v", "4", "-f", "rawvideo", "-"
    ])
    size = 64 * 36
    assert len(frames) == size * 4

    def mean_difference(index):
        current = frames[size * index:size * (index + 1)]
        return sum(abs(a - b) for a, b in zip(frames[:size], current)) / size

    assert mean_difference(1) < 1 and mean_difference(2) < 1
    assert mean_difference(3) > 5


def check_cv():
    file = ROOT / "CV/resume.pdf"
    info = subprocess.check_output(["pdfinfo", str(file)], text=True)
    assert re.search(r"(?m)^Pages:\s+2$", info)
    fonts = subprocess.check_output(["pdffonts", str(file)], text=True).splitlines()[2:]
    assert fonts and all(re.search(r"^\S*TimesNewRoman\S*\s+.*\byes\s+yes\s+yes\s+\d+\s+\d+$", row) for row in fonts)
    cv = subprocess.check_output(["pdftotext", "-layout", str(file), "-"], text=True)
    assert re.search(r"(?m)^The Chinese University of Hong Kong\s+Hong Kong\b", cv)
    assert re.search(r"(?m)^The Chinese University of Hong Kong, Shenzhen\s+Shenzhen\b", cv)
    assert "Outstanding Graduate, School of Data Science, CUHK-Shenzhen" in cv
    pages = [" ".join(page.split()) for page in cv.split("\f") if page.strip()]
    assert pages[0].startswith("Yimou Wu ")
    assert "(Kevin)" not in cv and "(Kevin)" not in info
    assert re.findall(r"(?m)^RESEARCH EXPERIENCE[ \t]*$", cv) == ["RESEARCH EXPERIENCE"]
    home = (ROOT / "index.html").read_text()
    interests = re.search(r'<p class="hero-intro" id="research-interests">\s*([^<]+)</p>', home)
    assert interests, "Missing research interests on the homepage"
    statement = " ".join(interests[1].split())
    assert re.search(r"EDUCATION.*Visiting Student.*Research interests\. " + re.escape(statement)
                     + r" RESEARCH EXPERIENCE", pages[0])
    assert not re.search(r"(?i)additional research|selected research|2\s*/\s*2", cv)
    assert pages[1].startswith("OmniPiano:")
    featured = ("Deep Prior Learning for Embodied Perception", "RoboMemory: A Brain-inspired")
    other = ("OmniPiano: Diverse Dexterous", "Particle importance analysis:",
             "Neural Network Aided Kalman Filtering")
    for idx, titles in enumerate((featured, other)):
        for title in titles:
            assert pages[idx].count(title) == 1 and title not in pages[1 - idx], title
    assert "First author" in pages[0] and "Co-first author" in pages[0]
    assert "MPhil student, The Chinese University of Hong Kong" in pages[0]
    assert "MPhil in Surgery (robotics), Faculty of Medicine. Advisor: Prof. Zheng Li." in pages[0]
    assert re.search(r"Co-first author.*CoRL\), Nov 2026.*Earlier version accepted at a NeurIPS 2025 workshop", pages[0])
    assert "President, School of Data Science Student Club" not in cv and "(36/210)" not in cv
    assert pages[1].count("Co-author") == 2 and "First author" in pages[1]
    assert "Embodied-AI-Guide" in pages[1] and "Contributor" in pages[1]
    assert "Contributor | 17.1k GitHub stars" in pages[1]
    assert "Sep 2021–Jul 2025" in pages[0] and "Jun 2023–Aug 2023" in pages[0]
    assert "Jan 2026–May 2026" in pages[1]
    assert re.search(r"INTERNSHIP EXPERIENCE.*Shenzhen Institute of Artificial Intelligence and Robotics "
                     r"for Society May 2024–Nov 2024.*ByteDance Dec 2023–Feb 2024", pages[1])
    assert re.search(r"SKILLSET AI agents for research and software development\. Languages & Tools.*"
                     r"ML & Robotics.*Vision foundation model training.*3D reconstruction", pages[1])
    assert re.search(r"(?m)^Languages & Tools\. [^\n]+\nML & Robotics\.", cv)
    assert "CasADi" not in cv
    for award, date in (
        ("Outstanding Graduate", "May 2025"),
        ("Second Prize", "Jan 2023"),
        ("Peer Advisor Award", "Dec 2024"),
    ):
        assert re.search(rf"(?m)^{award}[^\n]+{date} \(approx\.\)$", cv)
    assert "Peer Advisor Award, School of Data Science, 2024" in home
    assert "ByteDance" not in home



if __name__ == "__main__":
    project = Page(ROOT / "vpggt/index.html")
    home = Page(ROOT / "index.html")
    check_tables(project)
    check_assets(project, home)
    check_videos()
    check_robomemory_intro()
    check_cv()
    print(f"PASS: {len(TABLES)} paper tables, publication links and assets, {len(VIDEOS)} H.264 videos, RoboMemory intro, two-page CV")
