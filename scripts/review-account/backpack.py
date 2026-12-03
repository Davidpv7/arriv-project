"""Upload two clearly-marked sample PDFs to the reviewer's Backpack, as the reviewer.
Usage: python3 -I backpack.py <supabase_url> <publishable_key> <email> <password>"""
import json, sys, uuid, urllib.request

url, key, email, pw = sys.argv[1:5]

def pdf(lines):
    text = " ".join(f"({l}) Tj 0 -28 Td" for l in lines)
    stream = f"BT /F1 20 Tf 60 760 Td {text} ET".encode()
    objs = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out, offs = b"%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offs.append(len(out)); out += b"%d 0 obj\n" % i + o + b"\nendobj\n"
    x = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1)
    out += b"".join(b"%010d 00000 n \n" % o for o in offs)
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, x)
    return out

def call(method, path, body=None, token=None, ctype="application/json", extra=None):
    h = {"apikey": key, "Content-Type": ctype}
    if token: h["Authorization"] = f"Bearer {token}"
    h.update(extra or {})
    data = body if isinstance(body, bytes) or body is None else json.dumps(body).encode()
    r = urllib.request.urlopen(urllib.request.Request(url + path, data=data, headers=h, method=method))
    raw = r.read()
    return json.loads(raw) if raw else None

s = call("POST", "/auth/v1/token?grant_type=password", {"email": email, "password": pw})
tok, me = s["access_token"], s["user"]["id"]
folders = {f["kind"]: f["id"] for f in call("GET", "/rest/v1/backpack_folders?select=id,kind", token=tok)}

docs = [
    ("identity", "Sample passport page (demo)", ["SAMPLE DOCUMENT FOR APP REVIEW", "Not a real passport.", "Arriv demo account."]),
    ("education", "Sample enrolment letter (demo)", ["SAMPLE DOCUMENT FOR APP REVIEW", "Not a real enrolment letter.", "Arriv demo account."]),
]
for kind, name, lines in docs:
    did = str(uuid.uuid4()); path = f"{me}/{did}"; body = pdf(lines)
    call("POST", f"/storage/v1/object/backpack/{path}", body, tok, "application/pdf")
    call("POST", "/rest/v1/documents", {"id": did, "owner_id": me, "folder_id": folders[kind], "name": name,
         "storage_path": path, "mime_type": "application/pdf", "size_bytes": len(body), "uploaded_by": me},
         tok, extra={"Prefer": "return=minimal"})
    print("uploaded", name)
