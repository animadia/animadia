from pathlib import Path

api = Path("api/animasipar-api-worker-system-v1.js").read_text(encoding="utf-8")
admin = Path("website/admin.html").read_text(encoding="utf-8")

public_start = api.indexOf if False else api.find('if (url.pathname === "/api/v1/system/status"')
assert public_start >= 0, "Public system status route is missing"
public_end = api.find('if (url.pathname === "/api/v1/db-check"', public_start)
assert public_end > public_start, "Public status route boundary is missing"
public_route = api[public_start:public_end]
assert "getSystemStatus(db)" not in public_route, "Public status must not expose detailed schema diagnostics"
assert "migration_v6" not in public_route and "missing_columns" not in public_route, "Public status exposes schema internals"

db_check_start = public_end
db_check_end = api.find('if (url.pathname === "/api/v1/site-edits"', db_check_start)
assert db_check_end > db_check_start, "Database diagnostic route boundary is missing"
db_check_route = api[db_check_start:db_check_end]
assert "authorized(request,env)" in db_check_route, "Database diagnostic route must require Admin API authorization"

admin_handler_start = api.find("async function handleAdmin")
assert admin_handler_start >= 0, "Admin handler is missing"
admin_handler = api[admin_handler_start:]
assert "if (!authorized(request, env))" in admin_handler[:300], "Admin authorization guard must run before routes"
assert '"/api/v1/admin/system-status"' in admin_handler, "Authenticated schema diagnostic route is missing"

assert "request('/api/v1/admin/system-status')" in admin, "Admin UI must use authenticated schema diagnostics"
assert "fetch(API+'/api/v1/system/status'" not in admin, "Admin UI must not fetch private diagnostics from public endpoint"

print("Public diagnostics security checks passed.")
