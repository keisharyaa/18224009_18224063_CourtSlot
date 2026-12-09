
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent


# Normalize Python coverage report paths.
for component in ("backend", "integrator"):
    original = ROOT / component / "coverage.xml"
    target = ROOT / component / "coverage-sonar.xml"

    tree = ET.parse(original)
    document = tree.getroot()

    sources = document.find("sources")

    if sources is None:
        sources = ET.SubElement(document, "sources")

    sources.clear()
    ET.SubElement(sources, "source").text = "."

    for entry in document.findall(".//class"):
        filename = entry.get("filename", "")
        filename = filename.replace("\\", "/")

        if filename.startswith(f"{component}/app/"):
            normalized = filename

        elif filename.startswith("app/"):
            normalized = f"{component}/{filename}"

        elif "/app/" in filename:
            suffix = filename.split("/app/", 1)[1]
            normalized = f"{component}/app/{suffix}"

        else:
            normalized = f"{component}/app/{filename}"

        if not (ROOT / normalized).is_file():
            raise FileNotFoundError(normalized)

        entry.set("filename", normalized)

    tree.write(
        target,
        encoding="utf-8",
        xml_declaration=True,
    )

    print(f"Prepared: {target.relative_to(ROOT)}")


# Normalize mobile LCOV report paths.
original = ROOT / "mobile/coverage/lcov.info"
target = ROOT / "mobile/coverage/lcov-sonar.info"

output = []

for line in original.read_text(encoding="utf-8").splitlines():
    if line.startswith("SF:"):
        filename = line[3:].replace("\\", "/")

        if "/mobile/" in filename:
            filename = "mobile/" + filename.split("/mobile/", 1)[1]

        elif not filename.startswith("mobile/"):
            filename = "mobile/" + filename

        if not (ROOT / filename).is_file():
            raise FileNotFoundError(filename)

        line = "SF:" + filename

    output.append(line)

target.write_text(
    "\n".join(output) + "\n",
    encoding="utf-8",
)

print(f"Prepared: {target.relative_to(ROOT)}")
print("Coverage reports ready for SonarQube.")
