"use client";

import { useState, useEffect, useCallback } from "react";
import type { EC2Instance } from "@/lib/aws";
import styles from "./Dashboard.module.css";

type SortKey = "name" | "state" | "type" | "az" | "launchTime";
type FilterState = "all" | "running" | "stopped" | "pending" | "stopping";

const STATE_COLORS: Record<string, string> = {
  running: "#00e676",
  stopped: "#ff3d47",
  pending: "#ffd740",
  stopping: "#ff6d00",
  "shutting-down": "#ff6d00",
  terminated: "#4a5a6a",
  rebooting: "#b388ff",
};

const STATE_LABELS: Record<string, string> = {
  running: "RUNNING",
  stopped: "STOPPED",
  pending: "PENDING",
  stopping: "STOPPING",
  "shutting-down": "SHUTTING DOWN",
  terminated: "TERMINATED",
  rebooting: "REBOOTING",
};

function formatUptime(launchTime: string | null): string {
  if (!launchTime) return "—";
  const diff = Date.now() - new Date(launchTime).getTime();
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", {
    month: "short", day: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: false,
  });
}

export default function Dashboard() {
  const [instances, setInstances] = useState<EC2Instance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<EC2Instance | null>(null);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);
  const [filter, setFilter] = useState<FilterState>("all");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortAsc, setSortAsc] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const fetchInstances = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/instances");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch");
      setInstances(data.instances);
      setLastRefresh(new Date());
      // Update selected if open
      if (selected) {
        const updated = data.instances.find((i: EC2Instance) => i.instanceId === selected.instanceId);
        if (updated) setSelected(updated);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [selected]);

  useEffect(() => { fetchInstances(); }, []);

  // Auto-refresh every 15s
  useEffect(() => {
    const id = setInterval(() => fetchInstances(true), 15000);
    return () => clearInterval(id);
  }, [fetchInstances]);

  const showToast = (msg: string, type: "ok" | "err") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleAction = async (instanceId: string, action: "start" | "stop") => {
    setActionLoading((p) => ({ ...p, [instanceId]: true }));
    try {
      const res = await fetch(`/api/instances/${instanceId}/${action}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      showToast(`Instance ${action === "start" ? "starting" : "stopping"}…`, "ok");
      setTimeout(() => fetchInstances(true), 2000);
      setTimeout(() => fetchInstances(true), 6000);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Action failed", "err");
    } finally {
      setActionLoading((p) => ({ ...p, [instanceId]: false }));
    }
  };

  const filtered = instances
    .filter((i) => {
      if (filter !== "all" && i.state !== filter) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          i.name.toLowerCase().includes(q) ||
          i.instanceId.toLowerCase().includes(q) ||
          i.type.toLowerCase().includes(q) ||
          i.publicIp?.includes(q) ||
          i.privateIp?.includes(q) ||
          i.az.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      let va = a[sortKey] ?? "";
      let vb = b[sortKey] ?? "";
      if (typeof va === "string") va = va.toLowerCase();
      if (typeof vb === "string") vb = vb.toLowerCase();
      if (va < vb) return sortAsc ? -1 : 1;
      if (va > vb) return sortAsc ? 1 : -1;
      return 0;
    });

  const counts = {
    all: instances.length,
    running: instances.filter((i) => i.state === "running").length,
    stopped: instances.filter((i) => i.state === "stopped").length,
    pending: instances.filter((i) => i.state === "pending").length,
    stopping: instances.filter((i) => i.state === "stopping").length,
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(true); }
  };

  return (
    <div className={styles.root}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.logo}>
            <span className={styles.logoBracket}>[</span>
            <span className={styles.logoText}>EC2</span>
            <span className={styles.logoBracket}>]</span>
          </div>
          <div className={styles.headerMeta}>
            <span className={styles.headerTitle}>Control Panel</span>
            <span className={styles.headerRegion}>
              ◈ {process.env.NEXT_PUBLIC_AWS_REGION || "us-east-1"}
            </span>
          </div>
        </div>
        <div className={styles.headerRight}>
          {lastRefresh && (
            <span className={styles.lastRefresh}>
              SYNCED {lastRefresh.toLocaleTimeString("en-US", { hour12: false })}
            </span>
          )}
          <button className={styles.refreshBtn} onClick={() => fetchInstances()} disabled={loading}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
              style={{ animation: loading ? "spin 0.8s linear infinite" : "none" }}>
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            REFRESH
          </button>
        </div>
      </header>

      {/* Stats bar */}
      <div className={styles.statsBar}>
        {(["all", "running", "stopped", "pending", "stopping"] as FilterState[]).map((s) => (
          <button
            key={s}
            className={`${styles.statChip} ${filter === s ? styles.statChipActive : ""}`}
            onClick={() => setFilter(s)}
          >
            <span className={styles.statDot} style={{
              background: s === "all" ? "var(--accent)" :
                s === "running" ? "var(--green)" :
                s === "stopped" ? "var(--red)" :
                s === "pending" ? "var(--yellow)" : "var(--orange)"
            }} />
            <span className={styles.statLabel}>{s.toUpperCase()}</span>
            <span className={styles.statCount}>{counts[s]}</span>
          </button>
        ))}
        <div className={styles.searchWrap}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            className={styles.searchInput}
            placeholder="Search instances…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className={styles.errorBanner}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          {error}
        </div>
      )}

      {/* Main layout */}
      <div className={styles.main}>
        {/* Table */}
        <div className={`${styles.tableWrap} ${selected ? styles.tableWrapNarrow : ""}`}>
          {loading && instances.length === 0 ? (
            <div className={styles.loadState}>
              <div className={styles.loadSpinner} />
              <span>Fetching instances…</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className={styles.loadState}>
              <span className={styles.emptyText}>No instances found</span>
            </div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  {(["name", "state", "type", "az"] as SortKey[]).map((k) => (
                    <th key={k} className={styles.th} onClick={() => handleSort(k)}>
                      {k.toUpperCase()}
                      {sortKey === k && <span className={styles.sortArrow}>{sortAsc ? " ▲" : " ▼"}</span>}
                    </th>
                  ))}
                  <th className={styles.th}>IP</th>
                  <th className={styles.th}>UPTIME</th>
                  <th className={styles.th}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inst) => (
                  <tr
                    key={inst.instanceId}
                    className={`${styles.tr} ${selected?.instanceId === inst.instanceId ? styles.trSelected : ""}`}
                    onClick={() => setSelected(selected?.instanceId === inst.instanceId ? null : inst)}
                  >
                    <td className={styles.td}>
                      <div className={styles.instanceName}>{inst.name}</div>
                      <div className={styles.instanceId}>{inst.instanceId}</div>
                    </td>
                    <td className={styles.td}>
                      <span className={styles.stateBadge} style={{ color: STATE_COLORS[inst.state] || "#7a8fa8" }}>
                        <span className={styles.statePulse} style={{
                          background: STATE_COLORS[inst.state] || "#7a8fa8",
                          animation: inst.state === "running" ? "pulse 2s ease-in-out infinite" : "none"
                        }} />
                        {STATE_LABELS[inst.state] || inst.state.toUpperCase()}
                      </span>
                    </td>
                    <td className={styles.td}>
                      <span className={styles.mono}>{inst.type}</span>
                    </td>
                    <td className={styles.td}>
                      <span className={styles.mono}>{inst.az}</span>
                    </td>
                    <td className={styles.td}>
                      <span className={styles.mono}>{inst.publicIp || inst.privateIp || "—"}</span>
                    </td>
                    <td className={styles.td}>
                      <span className={styles.mono}>
                        {inst.state === "running" ? formatUptime(inst.launchTime) : "—"}
                      </span>
                    </td>
                    <td className={styles.td} onClick={(e) => e.stopPropagation()}>
                      <div className={styles.actions}>
                        {inst.state === "stopped" && (
                          <button
                            className={`${styles.actionBtn} ${styles.actionStart}`}
                            disabled={!!actionLoading[inst.instanceId]}
                            onClick={() => handleAction(inst.instanceId, "start")}
                          >
                            {actionLoading[inst.instanceId] ? (
                              <div className={styles.btnSpinner} />
                            ) : (
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                                <polygon points="5,3 19,12 5,21" />
                              </svg>
                            )}
                            START
                          </button>
                        )}
                        {inst.state === "running" && (
                          <button
                            className={`${styles.actionBtn} ${styles.actionStop}`}
                            disabled={!!actionLoading[inst.instanceId]}
                            onClick={() => handleAction(inst.instanceId, "stop")}
                          >
                            {actionLoading[inst.instanceId] ? (
                              <div className={styles.btnSpinner} />
                            ) : (
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                                <rect x="3" y="3" width="18" height="18" />
                              </svg>
                            )}
                            STOP
                          </button>
                        )}
                        {!["running", "stopped"].includes(inst.state) && (
                          <span className={styles.transitioning}>TRANSITIONING</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Detail panel */}
        {selected && (
          <div className={styles.detail}>
            <div className={styles.detailHeader}>
              <div>
                <div className={styles.detailName}>{selected.name}</div>
                <div className={styles.detailId}>{selected.instanceId}</div>
              </div>
              <button className={styles.closeBtn} onClick={() => setSelected(null)}>✕</button>
            </div>

            <div className={styles.detailState}>
              <span style={{ color: STATE_COLORS[selected.state] || "#7a8fa8" }}>
                ● {STATE_LABELS[selected.state] || selected.state.toUpperCase()}
              </span>
            </div>

            <div className={styles.detailActions}>
              {selected.state === "stopped" && (
                <button
                  className={`${styles.actionBtnLg} ${styles.actionStart}`}
                  disabled={!!actionLoading[selected.instanceId]}
                  onClick={() => handleAction(selected.instanceId, "start")}
                >
                  {actionLoading[selected.instanceId] ? <div className={styles.btnSpinner} /> : null}
                  ▶ START INSTANCE
                </button>
              )}
              {selected.state === "running" && (
                <button
                  className={`${styles.actionBtnLg} ${styles.actionStop}`}
                  disabled={!!actionLoading[selected.instanceId]}
                  onClick={() => handleAction(selected.instanceId, "stop")}
                >
                  {actionLoading[selected.instanceId] ? <div className={styles.btnSpinner} /> : null}
                  ■ STOP INSTANCE
                </button>
              )}
            </div>

            <div className={styles.sections}>
              <Section title="COMPUTE">
                <Row label="Instance Type" value={selected.type} />
                <Row label="Architecture" value={selected.architecture} />
                <Row label="vCPU Cores" value={selected.cpuCores > 0 ? String(selected.cpuCores) : "—"} />
                <Row label="Hypervisor" value={selected.hypervisor} />
                <Row label="Virtualization" value={selected.virtualizationType} />
                <Row label="Platform" value={selected.platform || "linux"} />
              </Section>

              <Section title="NETWORK">
                <Row label="Public IP" value={selected.publicIp || "—"} mono />
                <Row label="Private IP" value={selected.privateIp || "—"} mono />
                <Row label="Public DNS" value={selected.publicDns || "—"} mono small />
                <Row label="VPC ID" value={selected.vpcId || "—"} mono />
                <Row label="Subnet ID" value={selected.subnetId || "—"} mono />
                <Row label="AZ" value={selected.az} mono />
                <Row label="Region" value={selected.region} mono />
              </Section>

              <Section title="STORAGE & IMAGE">
                <Row label="AMI ID" value={selected.imageId} mono />
                <Row label="Root Device" value={selected.rootDeviceName} mono />
                <Row label="Root Type" value={selected.rootDeviceType} />
                <Row label="Key Pair" value={selected.keyName || "—"} mono />
              </Section>

              <Section title="SECURITY">
                {selected.securityGroups.length > 0 ? selected.securityGroups.map((sg) => (
                  <Row key={sg.id} label={sg.id} value={sg.name} mono />
                )) : <Row label="Security Groups" value="—" />}
                <Row label="IAM Profile" value={selected.iamProfile?.split("/").pop() || "—"} mono small />
                <Row label="Monitoring" value={selected.monitoring} />
              </Section>

              <Section title="LIFECYCLE">
                <Row label="Launch Time" value={formatDate(selected.launchTime)} />
                <Row label="Uptime" value={selected.state === "running" ? formatUptime(selected.launchTime) : "—"} />
              </Section>

              {Object.keys(selected.tags).length > 0 && (
                <Section title="TAGS">
                  {Object.entries(selected.tags).map(([k, v]) => (
                    <Row key={k} label={k} value={v} />
                  ))}
                </Section>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className={styles.footer}>
        <span>{instances.length} instance{instances.length !== 1 ? "s" : ""} total</span>
        <span>·</span>
        <span>{counts.running} running</span>
        <span>·</span>
        <span>Auto-refresh 15s</span>
      </footer>

      {/* Toast */}
      {toast && (
        <div className={`${styles.toast} ${toast.type === "err" ? styles.toastErr : styles.toastOk}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={styles.section}>
      <div className={styles.sectionTitle}>{title}</div>
      {children}
    </div>
  );
}

function Row({ label, value, mono, small }: { label: string; value: string; mono?: boolean; small?: boolean }) {
  return (
    <div className={styles.row}>
      <span className={styles.rowLabel}>{label}</span>
      <span className={`${styles.rowValue} ${mono ? styles.mono : ""} ${small ? styles.small : ""}`}>{value}</span>
    </div>
  );
}
