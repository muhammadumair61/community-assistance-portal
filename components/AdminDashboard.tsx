"use client";

import {
  CSSProperties,
  FormEvent,
  Fragment,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createClient } from "@/lib/supabase-browser";

type RequestRow = {
  id: string;
  created_at: string;
  full_name: string;
  phone: string;
  street_address: string;
  city: string;
  state: string;
  zip_code: string;
  household_size: number;
  category: string;
  items_needed: string;
  urgency: string;
  picture_url: string;
  status: string;
};

type DuplicateMatch = {
  request: RequestRow;
  reasons: string[];
};

export default function AdminDashboard() {
  const supabase = useMemo(() => createClient(), []);

  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loggedIn, setLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [cityFilter, setCityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [urgencyFilter, setUrgencyFilter] = useState("All");

  const [expandedRequestId, setExpandedRequestId] = useState<
    string | null
  >(null);

  const loadRequests = useCallback(
    async (showRefreshingState = false) => {
      if (showRefreshingState) {
        setIsRefreshing(true);
      }

      setError("");

      const { data, error: loadError } = await supabase
        .from("assistance_requests")
        .select(
          `
          id,
          created_at,
          full_name,
          phone,
          street_address,
          city,
          state,
          zip_code,
          household_size,
          category,
          items_needed,
          urgency,
          picture_url,
          status
          `
        )
        .order("created_at", { ascending: false });

      if (loadError) {
        setError(loadError.message);
        setIsRefreshing(false);
        return;
      }

      setRows((data as RequestRow[]) || []);
      setLastRefreshedAt(new Date());
      setIsRefreshing(false);
    },
    [supabase]
  );

  useEffect(() => {
    async function checkSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const isLoggedIn = Boolean(session);

      setLoggedIn(isLoggedIn);

      if (isLoggedIn) {
        await loadRequests();
      }

      setLoading(false);
    }

    checkSession();
  }, [loadRequests, supabase]);

  useEffect(() => {
    if (!loggedIn) {
      return;
    }

    const refreshVisibleDashboard = () => {
      if (document.visibilityState === "visible") {
        void loadRequests();
      }
    };

    const intervalId = window.setInterval(
      refreshVisibleDashboard,
      30_000
    );

    document.addEventListener(
      "visibilitychange",
      refreshVisibleDashboard
    );

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener(
        "visibilitychange",
        refreshVisibleDashboard
      );
    };
  }, [loggedIn, loadRequests]);

  const duplicateMatchesByRequestId = useMemo(() => {
    const matchesById = new Map<string, DuplicateMatch[]>();

    rows.forEach((request) => {
      const matches: DuplicateMatch[] = [];

      rows.forEach((otherRequest) => {
        if (request.id === otherRequest.id) {
          return;
        }

        const reasons = getDuplicateReasons(request, otherRequest);

        if (reasons.length > 0) {
          matches.push({
            request: otherRequest,
            reasons,
          });
        }
      });

      matches.sort(
        (a, b) =>
          new Date(b.request.created_at).getTime() -
          new Date(a.request.created_at).getTime()
      );

      matchesById.set(request.id, matches);
    });

    return matchesById;
  }, [rows]);

  const filteredRows = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return rows.filter((request) => {
      const searchableText = [
        request.full_name,
        request.phone,
        request.street_address,
        request.city,
        request.state,
        request.zip_code,
        request.category,
        request.items_needed,
        request.urgency,
        request.status,
      ]
        .map((value) => String(value || "").toLowerCase())
        .join(" ");

      const matchesSearch =
        normalizedSearch === "" ||
        searchableText.includes(normalizedSearch);

      const matchesCity =
        cityFilter === "All" || request.city === cityFilter;

      const matchesStatus =
        statusFilter === "All" ||
        (request.status || "New") === statusFilter;

      const matchesCategory =
        categoryFilter === "All" ||
        request.category === categoryFilter;

      const matchesUrgency =
        urgencyFilter === "All" ||
        request.urgency === urgencyFilter;

      return (
        matchesSearch &&
        matchesCity &&
        matchesStatus &&
        matchesCategory &&
        matchesUrgency
      );
    });
  }, [
    rows,
    searchQuery,
    cityFilter,
    statusFilter,
    categoryFilter,
    urgencyFilter,
  ]);

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setLoading(true);

    const form = new FormData(e.currentTarget);

    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");

    const { error: loginError } =
      await supabase.auth.signInWithPassword({
        email,
        password,
      });

    if (loginError) {
      setError(loginError.message);
      setLoading(false);
      return;
    }

    setLoggedIn(true);
    await loadRequests();
    setLoading(false);
  }

  async function logout() {
    await supabase.auth.signOut();

    setLoggedIn(false);
    setRows([]);
    setError("");
    setExpandedRequestId(null);

    clearFilters();
  }

  async function updateStatus(id: string, newStatus: string) {
    setError("");

    const { error: updateError } = await supabase
      .from("assistance_requests")
      .update({ status: newStatus })
      .eq("id", id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setRows((currentRows) =>
      currentRows.map((row) =>
        row.id === id ? { ...row, status: newStatus } : row
      )
    );
  }

  function clearFilters() {
    setSearchQuery("");
    setCityFilter("All");
    setStatusFilter("All");
    setCategoryFilter("All");
    setUrgencyFilter("All");
    setExpandedRequestId(null);
  }

  function toggleRequestDetails(id: string) {
    setExpandedRequestId((currentId) =>
      currentId === id ? null : id
    );
  }

  const filtersAreActive =
    searchQuery.trim() !== "" ||
    cityFilter !== "All" ||
    statusFilter !== "All" ||
    categoryFilter !== "All" ||
    urgencyFilter !== "All";

  if (loading) {
    return (
      <div className="form-wrap">
        <div className="card">Loading...</div>
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div className="form-wrap">
        <h1>Administrator Login</h1>

        <form className="card" onSubmit={login}>
          {error && <div className="alert error">{error}</div>}

          <label>
            Email
            <input name="email" type="email" required />
          </label>

          <label>
            Password
            <input name="password" type="password" required />
          </label>

          <button className="button" type="submit">
            Sign In
          </button>
        </form>
      </div>
    );
  }

  const totalRequests = rows.length;

  const newRequests = rows.filter(
    (request) => (request.status || "New") === "New"
  ).length;

  const reviewingRequests = rows.filter(
    (request) => request.status === "Reviewing"
  ).length;

  const approvedRequests = rows.filter(
    (request) => request.status === "Approved"
  ).length;

  const completedRequests = rows.filter(
    (request) => request.status === "Completed"
  ).length;

  const declinedRequests = rows.filter(
    (request) => request.status === "Declined"
  ).length;

  return (
    <div className="admin-shell">
      <div className="toolbar">
        <div>
          <h1 style={{ marginBottom: 4 }}>
            Assistance Requests
          </h1>

          <span>
            {filtersAreActive
              ? `Showing ${filteredRows.length} of ${totalRequests} requests`
              : `${totalRequests} total requests`}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 8,
          }}
        >
          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              justifyContent: "flex-end",
            }}
          >
            <button
              className="button secondary"
              type="button"
              onClick={() => void loadRequests(true)}
              disabled={isRefreshing}
              style={{
                opacity: isRefreshing ? 0.65 : 1,
                cursor: isRefreshing ? "wait" : "pointer",
              }}
            >
              {isRefreshing ? "Refreshing..." : "Refresh Now"}
            </button>

            <button
              className="button secondary"
              type="button"
              onClick={logout}
            >
              Sign Out
            </button>
          </div>

          <span
            style={{
              color: "#64748b",
              fontSize: 12,
              textAlign: "right",
            }}
          >
            Auto-refreshes every 30 seconds
            {lastRefreshedAt
              ? ` · Last updated ${lastRefreshedAt.toLocaleTimeString(
                  "en-US",
                  { hour: "numeric", minute: "2-digit", second: "2-digit" }
                )}`
              : ""}
          </span>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(150px, 1fr))",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <SummaryCard
          title="Total"
          value={totalRequests}
          backgroundColor="#ffffff"
        />

        <SummaryCard
          title="New"
          value={newRequests}
          backgroundColor="#f8fafc"
        />

        <SummaryCard
          title="Reviewing"
          value={reviewingRequests}
          backgroundColor="#fffbeb"
        />

        <SummaryCard
          title="Approved"
          value={approvedRequests}
          backgroundColor="#eff6ff"
        />

        <SummaryCard
          title="Completed"
          value={completedRequests}
          backgroundColor="#f0fdf4"
        />

        <SummaryCard
          title="Declined"
          value={declinedRequests}
          backgroundColor="#fef2f2"
        />
      </div>

      <div
        className="card"
        style={{
          marginBottom: 24,
          padding: 20,
        }}
      >
        <div style={{ marginBottom: 16 }}>
          <label
            htmlFor="request-search"
            style={{
              display: "block",
              color: "#334155",
              fontSize: 14,
              fontWeight: 600,
              marginBottom: 8,
            }}
          >
            Search requests
          </label>

          <input
            id="request-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, phone, address, ZIP or requested items..."
            style={{
              width: "100%",
              minHeight: 44,
            }}
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 16,
            alignItems: "end",
          }}
        >
          <FilterSelect
            label="City"
            value={cityFilter}
            onChange={setCityFilter}
            options={["All", "Wylie", "Murphy", "Sachse"]}
          />

          <FilterSelect
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              "All",
              "New",
              "Reviewing",
              "Approved",
              "Completed",
              "Declined",
            ]}
          />

          <FilterSelect
            label="Category"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={["All", "Food", "Baby Items"]}
          />

          <FilterSelect
            label="Urgency"
            value={urgencyFilter}
            onChange={setUrgencyFilter}
            options={[
              "All",
              "Immediately",
              "Within a few days",
              "Within one week",
              "No urgent deadline",
            ]}
          />

          <button
            className="button secondary"
            type="button"
            onClick={clearFilters}
            disabled={!filtersAreActive}
            style={{
              minHeight: 44,
              opacity: filtersAreActive ? 1 : 0.55,
              cursor: filtersAreActive
                ? "pointer"
                : "not-allowed",
            }}
          >
            Clear Filters
          </button>
        </div>

        <div
          style={{
            marginTop: 16,
            color: "#64748b",
            fontSize: 14,
          }}
        >
          {filteredRows.length === totalRequests
            ? `Displaying all ${totalRequests} requests`
            : `Displaying ${filteredRows.length} of ${totalRequests} requests`}
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div
        className="card"
        style={{
          overflowX: "auto",
          padding: 0,
        }}
      >
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Name / Phone</th>
              <th>Address</th>
              <th>Household</th>
              <th>Need</th>
              <th>Urgency</th>
              <th>Picture</th>
              <th>Status</th>
              <th>Details</th>
            </tr>
          </thead>

          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  style={{
                    textAlign: "center",
                    padding: 40,
                  }}
                >
                  <strong>No matching requests found.</strong>

                  <div
                    style={{
                      color: "#64748b",
                      marginTop: 8,
                    }}
                  >
                    Try changing your search or clearing the
                    filters.
                  </div>
                </td>
              </tr>
            ) : (
              filteredRows.map((request) => {
                const isExpanded =
                  expandedRequestId === request.id;

                const currentStatus =
                  request.status || "New";

                const duplicateMatches =
                  duplicateMatchesByRequestId.get(request.id) || [];

                return (
                  <Fragment key={request.id}>
                    <tr>
                      <td>
                        {new Date(
                          request.created_at
                        ).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>

                      <td>
                        <strong>
                          {request.full_name || "Anonymous"}
                        </strong>

                        {duplicateMatches.length > 0 && (
                          <div style={{ marginTop: 7 }}>
                            <DuplicateBadge
                              count={duplicateMatches.length}
                            />
                          </div>
                        )}

                        <br />

                        <span>
                          {request.phone ||
                            "No phone provided"}
                        </span>
                      </td>

                      <td>
                        <div>{request.street_address}</div>

                        <div
                          style={{
                            color: "#6b7280",
                            marginTop: 4,
                          }}
                        >
                          {request.city}, {request.state}{" "}
                          {request.zip_code}
                        </div>

                        <a
                          href={buildGoogleMapsUrl(request)}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            display: "inline-block",
                            marginTop: 8,
                            color: "#2563eb",
                            fontSize: 13,
                            fontWeight: 700,
                            textDecoration: "none",
                          }}
                        >
                          📍 Open in Google Maps
                        </a>
                      </td>

                      <td>{request.household_size}</td>

                      <td>
                        <span className="badge">
                          {request.category}
                        </span>

                        <div
                          style={{
                            marginTop: 8,
                            maxWidth: 280,
                            whiteSpace: "pre-wrap",
                          }}
                        >
                          {request.items_needed}
                        </div>
                      </td>

                      <td>
                        <UrgencyBadge
                          urgency={request.urgency}
                        />
                      </td>

                      <td>
                        {request.picture_url ? (
                          <a
                            href={request.picture_url}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Open uploaded picture"
                            title="Click to view full-size picture"
                            style={{
                              display: "inline-block",
                              lineHeight: 0,
                            }}
                          >
                            <img
                              src={request.picture_url}
                              alt="Uploaded request"
                              style={{
                                width: 64,
                                height: 64,
                                objectFit: "cover",
                                borderRadius: 10,
                                border:
                                  "1px solid #dbe3f0",
                                boxShadow:
                                  "0 2px 6px rgba(15, 23, 42, 0.08)",
                              }}
                            />
                          </a>
                        ) : (
                          <div
                            style={{
                              width: 64,
                              height: 64,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              borderRadius: 10,
                              border:
                                "1px dashed #cbd5e1",
                              backgroundColor: "#f8fafc",
                              color: "#94a3b8",
                              fontSize: 12,
                              textAlign: "center",
                            }}
                          >
                            No image
                          </div>
                        )}
                      </td>

                      <td>
                        <select
                          value={currentStatus}
                          onChange={(e) =>
                            updateStatus(
                              request.id,
                              e.target.value
                            )
                          }
                          style={{
                            ...getStatusSelectStyle(
                              currentStatus
                            ),
                            minWidth: 125,
                          }}
                        >
                          <option value="New">New</option>
                          <option value="Reviewing">
                            Reviewing
                          </option>
                          <option value="Approved">
                            Approved
                          </option>
                          <option value="Completed">
                            Completed
                          </option>
                          <option value="Declined">
                            Declined
                          </option>
                        </select>
                      </td>

                      <td>
                        <button
                          type="button"
                          onClick={() =>
                            toggleRequestDetails(request.id)
                          }
                          aria-expanded={isExpanded}
                          style={{
                            minWidth: 110,
                            padding: "9px 12px",
                            border:
                              "1px solid #cbd5e1",
                            borderRadius: 8,
                            backgroundColor: isExpanded
                              ? "#e2e8f0"
                              : "#ffffff",
                            color: "#0f172a",
                            fontSize: 13,
                            fontWeight: 600,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {isExpanded
                            ? "▲ Hide"
                            : "▼ View Details"}
                        </button>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr>
                        <td
                          colSpan={9}
                          style={{
                            padding: 0,
                            backgroundColor: "#f8fafc",
                          }}
                        >
                          <RequestDetails
                            request={request}
                            onStatusChange={updateStatus}
                            duplicateMatches={duplicateMatches}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function RequestDetails({
  request,
  onStatusChange,
  duplicateMatches,
}: {
  request: RequestRow;
  onStatusChange: (
    id: string,
    status: string
  ) => Promise<void>;
  duplicateMatches: DuplicateMatch[];
}) {
  const currentStatus = request.status || "New";

  const submittedDate = new Date(
    request.created_at
  ).toLocaleString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div
      style={{
        padding: 24,
        borderTop: "1px solid #dbe3f0",
        borderBottom: "1px solid #dbe3f0",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 16,
          flexWrap: "wrap",
          marginBottom: 22,
        }}
      >
        <div>
          <h3
            style={{
              margin: 0,
              color: "#0f172a",
              fontSize: 20,
            }}
          >
            Request Details
          </h3>

          <div
            style={{
              color: "#64748b",
              fontSize: 14,
              marginTop: 5,
            }}
          >
            Submitted {submittedDate}
          </div>
        </div>

        <StatusBadge status={currentStatus} />
      </div>

      {duplicateMatches.length > 0 && (
        <DuplicateWarning
          currentRequest={request}
          matches={duplicateMatches}
        />
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: request.picture_url
            ? "minmax(0, 2fr) minmax(220px, 1fr)"
            : "1fr",
          gap: 24,
          alignItems: "start",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 16,
          }}
        >
          <DetailCard
            title="Applicant"
            content={
              <>
                <strong>
                  {request.full_name || "Anonymous"}
                </strong>

                <div
                  style={{
                    marginTop: 6,
                    color: "#475569",
                  }}
                >
                  {request.phone || "No phone provided"}
                </div>
              </>
            }
          />

          <DetailCard
            title="Full Address"
            content={
              <>
                <div>
                  {request.street_address ||
                    "No street address"}
                </div>

                <div
                  style={{
                    marginTop: 6,
                    color: "#475569",
                  }}
                >
                  {request.city}, {request.state}{" "}
                  {request.zip_code}
                </div>

                <a
                  href={buildGoogleMapsUrl(request)}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: "inline-block",
                    marginTop: 12,
                    color: "#2563eb",
                    fontSize: 14,
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  📍 Get Directions
                </a>
              </>
            }
          />

          <DetailCard
            title="Household Size"
            content={
              <strong>
                {request.household_size}{" "}
                {request.household_size === 1
                  ? "person"
                  : "people"}
              </strong>
            }
          />

          <DetailCard
            title="Assistance Type"
            content={
              <span className="badge">
                {request.category || "Not specified"}
              </span>
            }
          />

          <DetailCard
            title="Urgency"
            content={
              <UrgencyBadge urgency={request.urgency} />
            }
          />

          <DetailCard
            title="Update Status"
            content={
              <select
                value={currentStatus}
                onChange={(e) =>
                  onStatusChange(
                    request.id,
                    e.target.value
                  )
                }
                style={{
                  ...getStatusSelectStyle(currentStatus),
                  width: "100%",
                  minHeight: 42,
                }}
              >
                <option value="New">New</option>
                <option value="Reviewing">
                  Reviewing
                </option>
                <option value="Approved">
                  Approved
                </option>
                <option value="Completed">
                  Completed
                </option>
                <option value="Declined">
                  Declined
                </option>
              </select>
            }
          />

          <div
            style={{
              gridColumn: "1 / -1",
              backgroundColor: "#ffffff",
              border: "1px solid #dbe3f0",
              borderRadius: 12,
              padding: 18,
            }}
          >
            <div
              style={{
                color: "#64748b",
                fontSize: 13,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                marginBottom: 10,
              }}
            >
              Items Needed
            </div>

            <div
              style={{
                color: "#0f172a",
                whiteSpace: "pre-wrap",
                lineHeight: 1.6,
              }}
            >
              {request.items_needed ||
                "No item details provided."}
            </div>
          </div>
        </div>

        {request.picture_url && (
          <div
            style={{
              backgroundColor: "#ffffff",
              border: "1px solid #dbe3f0",
              borderRadius: 12,
              padding: 16,
            }}
          >
            <div
              style={{
                color: "#64748b",
                fontSize: 13,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                marginBottom: 12,
              }}
            >
              Uploaded Picture
            </div>

            <a
              href={request.picture_url}
              target="_blank"
              rel="noreferrer"
              title="Open full-size picture"
              style={{
                display: "block",
                lineHeight: 0,
              }}
            >
              <img
                src={request.picture_url}
                alt="Uploaded request"
                style={{
                  display: "block",
                  width: "100%",
                  maxHeight: 320,
                  objectFit: "contain",
                  borderRadius: 10,
                  backgroundColor: "#f1f5f9",
                  border: "1px solid #e2e8f0",
                }}
              />
            </a>

            <a
              href={request.picture_url}
              target="_blank"
              rel="noreferrer"
              style={{
                display: "inline-block",
                marginTop: 12,
                color: "#2563eb",
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              Open full-size picture
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

function buildGoogleMapsUrl(request: RequestRow) {
  const fullAddress = [
    request.street_address,
    request.city,
    request.state,
    request.zip_code,
  ]
    .filter(Boolean)
    .join(", ");

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    fullAddress
  )}`;
}

function normalizePhone(phone: string) {
  const digits = String(phone || "").replace(/\D/g, "");

  if (digits.length === 11 && digits.startsWith("1")) {
    return digits.slice(1);
  }

  return digits;
}

function normalizeAddress(address: string) {
  return String(address || "")
    .trim()
    .toLowerCase()
    .replace(/\b(street)\b/g, "st")
    .replace(/\b(avenue)\b/g, "ave")
    .replace(/\b(road)\b/g, "rd")
    .replace(/\b(drive)\b/g, "dr")
    .replace(/\b(lane)\b/g, "ln")
    .replace(/\b(court)\b/g, "ct")
    .replace(/\b(boulevard)\b/g, "blvd")
    .replace(/\b(place)\b/g, "pl")
    .replace(/\b(parkway)\b/g, "pkwy")
    .replace(/\b(apartment)\b/g, "apt")
    .replace(/[^a-z0-9]/g, "");
}

function normalizeZip(zipCode: string) {
  return String(zipCode || "").trim().slice(0, 5);
}

function getDuplicateReasons(
  request: RequestRow,
  otherRequest: RequestRow
) {
  const reasons: string[] = [];

  const requestPhone = normalizePhone(request.phone);
  const otherPhone = normalizePhone(otherRequest.phone);

  if (
    requestPhone.length >= 10 &&
    requestPhone === otherPhone
  ) {
    reasons.push("Same phone number");
  }

  const requestAddress = normalizeAddress(
    request.street_address
  );
  const otherAddress = normalizeAddress(
    otherRequest.street_address
  );
  const requestZip = normalizeZip(request.zip_code);
  const otherZip = normalizeZip(otherRequest.zip_code);

  if (
    requestAddress.length > 0 &&
    requestZip.length === 5 &&
    requestAddress === otherAddress &&
    requestZip === otherZip
  ) {
    reasons.push("Same street address and ZIP code");
  }

  return reasons;
}

function DuplicateBadge({
  count,
}: {
  count: number;
}) {
  return (
    <span
      title={`${count} possible duplicate ${
        count === 1 ? "entry" : "entries"
      } found`}
      style={{
        display: "inline-block",
        padding: "4px 9px",
        borderRadius: 999,
        backgroundColor: "#fee2e2",
        color: "#991b1b",
        border: "1px solid #fca5a5",
        fontSize: 12,
        fontWeight: 700,
        whiteSpace: "nowrap",
      }}
    >
      ⚠ Possible Duplicate
      {count > 1 ? ` (${count})` : ""}
    </span>
  );
}

function DuplicateWarning({
  currentRequest,
  matches,
}: {
  currentRequest: RequestRow;
  matches: DuplicateMatch[];
}) {
  return (
    <div
      style={{
        marginBottom: 22,
        padding: 18,
        backgroundColor: "#fff7ed",
        border: "1px solid #fdba74",
        borderRadius: 12,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
          marginBottom: 12,
        }}
      >
        <DuplicateBadge count={matches.length} />

        <strong style={{ color: "#9a3412" }}>
          Review before approving this request
        </strong>
      </div>

      <div
        style={{
          color: "#7c2d12",
          fontSize: 14,
          lineHeight: 1.5,
          marginBottom: 14,
        }}
      >
        This request shares a phone number or address with
        another submission. It may still be legitimate, such as
        a repeat request from the same household.
      </div>

      <div
        style={{
          display: "grid",
          gap: 10,
        }}
      >
        {matches.map(({ request, reasons }) => (
          <div
            key={request.id}
            style={{
              backgroundColor: "#ffffff",
              border: "1px solid #fed7aa",
              borderRadius: 10,
              padding: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <strong style={{ color: "#0f172a" }}>
                {request.full_name || "Anonymous"}
              </strong>

              <span
                style={{
                  color: "#64748b",
                  fontSize: 13,
                }}
              >
                {new Date(
                  request.created_at
                ).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>

            <div
              style={{
                marginTop: 7,
                color: "#475569",
                fontSize: 14,
                lineHeight: 1.5,
              }}
            >
              <div>
                Phone:{" "}
                {request.phone || "No phone provided"}
              </div>

              <div>
                Address: {request.street_address},{" "}
                {request.city}, {request.state}{" "}
                {request.zip_code}
              </div>

              <div>
                Status: {request.status || "New"}
              </div>
            </div>

            <div
              style={{
                marginTop: 9,
                color: "#9a3412",
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              Match reason: {reasons.join(" and ")}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          marginTop: 12,
          color: "#9a3412",
          fontSize: 12,
        }}
      >
        Current request ID: {currentRequest.id}
      </div>
    </div>
  );
}

function getStatusSelectStyle(
  status: string
): CSSProperties {
  let backgroundColor = "#f1f5f9";
  let color = "#475569";
  let borderColor = "#cbd5e1";

  if (status === "Reviewing") {
    backgroundColor = "#fef3c7";
    color = "#92400e";
    borderColor = "#f59e0b";
  } else if (status === "Approved") {
    backgroundColor = "#dbeafe";
    color = "#1d4ed8";
    borderColor = "#60a5fa";
  } else if (status === "Completed") {
    backgroundColor = "#dcfce7";
    color = "#166534";
    borderColor = "#4ade80";
  } else if (status === "Declined") {
    backgroundColor = "#fee2e2";
    color = "#991b1b";
    borderColor = "#f87171";
  }

  return {
    backgroundColor,
    color,
    border: `1px solid ${borderColor}`,
    borderRadius: 8,
    padding: "9px 34px 9px 10px",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  };
}

function DetailCard({
  title,
  content,
}: {
  title: string;
  content: ReactNode;
}) {
  return (
    <div
      style={{
        backgroundColor: "#ffffff",
        border: "1px solid #dbe3f0",
        borderRadius: 12,
        padding: 18,
      }}
    >
      <div
        style={{
          color: "#64748b",
          fontSize: 13,
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.04em",
          marginBottom: 10,
        }}
      >
        {title}
      </div>

      <div
        style={{
          color: "#0f172a",
          lineHeight: 1.5,
        }}
      >
        {content}
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <label
      style={{
        display: "block",
        margin: 0,
      }}
    >
      <span
        style={{
          display: "block",
          color: "#334155",
          fontSize: 14,
          fontWeight: 600,
          marginBottom: 8,
        }}
      >
        {label}
      </span>

      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: "100%",
          minHeight: 44,
        }}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option === "All"
              ? label === "City"
                ? "All Cities"
                : label === "Status"
                  ? "All Statuses"
                  : label === "Category"
                    ? "All Categories"
                    : label === "Urgency"
                      ? "All Urgencies"
                      : `All ${label}`
              : option}
          </option>
        ))}
      </select>
    </label>
  );
}

function SummaryCard({
  title,
  value,
  backgroundColor,
}: {
  title: string;
  value: number;
  backgroundColor: string;
}) {
  return (
    <div
      style={{
        backgroundColor,
        border: "1px solid #dbe3f0",
        borderRadius: 14,
        padding: 18,
        boxShadow:
          "0 2px 8px rgba(15, 23, 42, 0.04)",
      }}
    >
      <div
        style={{
          color: "#64748b",
          fontSize: 14,
          fontWeight: 600,
          marginBottom: 8,
        }}
      >
        {title}
      </div>

      <div
        style={{
          color: "#0f172a",
          fontSize: 30,
          fontWeight: 700,
          lineHeight: 1,
        }}
      >
        {value}
      </div>
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: string;
}) {
  let backgroundColor = "#f1f5f9";
  let color = "#475569";

  if (status === "Reviewing") {
    backgroundColor = "#fef3c7";
    color = "#92400e";
  } else if (status === "Approved") {
    backgroundColor = "#dbeafe";
    color = "#1d4ed8";
  } else if (status === "Completed") {
    backgroundColor = "#dcfce7";
    color = "#166534";
  } else if (status === "Declined") {
    backgroundColor = "#fee2e2";
    color = "#991b1b";
  }

  return (
    <span
      style={{
        display: "inline-block",
        padding: "6px 12px",
        borderRadius: 999,
        backgroundColor,
        color,
        fontSize: 13,
        fontWeight: 700,
        whiteSpace: "nowrap",
      }}
    >
      {status || "New"}
    </span>
  );
}

function UrgencyBadge({
  urgency,
}: {
  urgency: string;
}) {
  let backgroundColor = "#f3f4f6";
  let color = "#374151";

  if (urgency === "Immediately") {
    backgroundColor = "#fee2e2";
    color = "#991b1b";
  } else if (urgency === "Within a few days") {
    backgroundColor = "#ffedd5";
    color = "#9a3412";
  } else if (urgency === "Within one week") {
    backgroundColor = "#fef3c7";
    color = "#92400e";
  }

  return (
    <span
      style={{
        display: "inline-block",
        padding: "4px 10px",
        borderRadius: 999,
        backgroundColor,
        color,
        fontSize: 13,
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      {urgency || "Not specified"}
    </span>
  );
}