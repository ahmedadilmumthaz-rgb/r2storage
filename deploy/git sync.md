# VPS Update & Git Sync Guide

All persistent data (SQLite database and blobs) lives in `/var/lib/<INSTANCE>` and configuration lives in `/etc/<INSTANCE>/env`, completely separate from the application code in `/opt/<INSTANCE>`. Updating the code never touches your data or secrets.

Replace `<INSTANCE>` with your instance name (default: `r2storage`).

---

## Option A: Standard in-place update (`git pull`)

Use this when `/opt/<INSTANCE>` is already a git clone:

```bash
# 1. Back up data first
sudo tar czf /tmp/<INSTANCE>-backup-$(date +%F).tar.gz /var/lib/<INSTANCE>

# 2. Pull latest code
cd /opt/<INSTANCE>
sudo -u <INSTANCE> git pull

# 3. Rebuild backend + frontend
cd /opt/<INSTANCE>/backend
sudo -u <INSTANCE> npm install --no-fund --no-audit
sudo -u <INSTANCE> npm run build

cd /opt/<INSTANCE>/frontend
sudo -u <INSTANCE> npm install --no-fund --no-audit
sudo -u <INSTANCE> npm run build

# 4. Copy frontend assets into backend/dist/public
sudo -u <INSTANCE> mkdir -p /opt/<INSTANCE>/backend/dist/public
sudo -u <INSTANCE> cp -R /opt/<INSTANCE>/frontend/dist/. /opt/<INSTANCE>/backend/dist/public/

# 5. Restart service (ExecStartPre runs `npx prisma db push` automatically)
sudo systemctl restart <INSTANCE>
sudo systemctl status <INSTANCE>

# 6. Verify health
curl -sf http://127.0.0.1:<PORT>/health
```

---

## Option B: Replacing a non-git `/opt/<INSTANCE>` with a fresh git clone

If `/opt/<INSTANCE>` was originally copied without `.git`, replace only the code directory while keeping `/var/lib/<INSTANCE>` and `/etc/<INSTANCE>/env` intact:

```bash
# 1. Stop the service
sudo systemctl stop <INSTANCE>

# 2. Back up data and current code
sudo cp -r /var/lib/<INSTANCE> /var/lib/<INSTANCE>.backup.$(date +%Y%m%d)
sudo cp -r /opt/<INSTANCE> /opt/<INSTANCE>.backup.$(date +%Y%m%d)

# 3. Remove old code (NOT /var/lib/<INSTANCE> or /etc/<INSTANCE>/env)
sudo rm -rf /opt/<INSTANCE>

# 4. Clone fresh repo and fix ownership
sudo git clone <your-repo-url> /opt/<INSTANCE>
sudo chown -R <INSTANCE>:<INSTANCE> /opt/<INSTANCE>

# 5. Install and build backend + frontend
cd /opt/<INSTANCE>/backend
sudo -u <INSTANCE> npm install --no-fund --no-audit
sudo -u <INSTANCE> npm run build

cd /opt/<INSTANCE>/frontend
sudo -u <INSTANCE> npm install --no-fund --no-audit
sudo -u <INSTANCE> npm run build

# 6. Copy frontend to backend/dist/public
sudo -u <INSTANCE> mkdir -p /opt/<INSTANCE>/backend/dist/public
sudo -u <INSTANCE> cp -R /opt/<INSTANCE>/frontend/dist/. /opt/<INSTANCE>/backend/dist/public/

# 7. Start the service and verify
sudo systemctl start <INSTANCE>
sudo systemctl status <INSTANCE>
curl -sf http://127.0.0.1:<PORT>/health
```

### Verify existing data is connected

```bash
ls -la /var/lib/<INSTANCE>/storage.db
ls -la /var/lib/<INSTANCE>/storage_blobs/
sudo grep -E "DATABASE_URL|STORAGE_DIR" /etc/<INSTANCE>/env
```

Once confirmed working, you can remove the temporary backups:

```bash
sudo rm -rf /opt/<INSTANCE>.backup.*
sudo rm -rf /var/lib/<INSTANCE>.backup.*
```
