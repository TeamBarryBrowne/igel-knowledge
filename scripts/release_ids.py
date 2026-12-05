import re
from urllib.parse import quote


def os_release(row):
    pub = row["pub"]
    pub = re.sub(r" BUILD \d+", "", pub)
    pub = re.sub(r"^12\.00\.", "12.0.", pub)
    pub = re.sub(r"^12\.0(\d)\.", r"12.\1.", pub)
    lts = " LTS" in pub
    base = re.match(r"(12\.\d+\.\d+)", pub).group(1)
    pr = re.search(r"PR (\d+)", pub)
    kind = "hotfix" if pr else ("major" if re.search(r"\.(0|900|100)$", base) else "patch")
    rid = f"os-{base}" + (f"-pr{pr.group(1)}" if pr else "")
    return {"id": rid, "product": "os", "name": f"IGEL OS {pub}", "version": base,
            "label": pub, "date": row["d"], "kind": kind, "lts": lts,
            "url": f"https://app.igel.com/app/base_system/{quote(row['v'], safe='')}/history"}
