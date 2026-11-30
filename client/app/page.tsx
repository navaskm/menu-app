"use client";
import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Eye, EyeOff, LayoutDashboard, LogOut, RefreshCw, X, ChevronDown, Check, Search } from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────
type Category = { id: string; name: string };
type MenuItem = {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  category: { id: string; name: string };
};
type Restaurant = { id: string; name: string; logo: string | null; tagline: string | null };
type AuthUser = { id: string; name: string; role: "OWNER" | "MANAGER"; email: string; phone: string };

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const DATA_CHANGE_KEY = "tasty-data-change";
const PRICE_RANGES = ["All prices", "Under ₹200", "₹200 – ₹300", "Above ₹300"] as const;

// ── Skeleton card ─────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <article className="min-w-0 overflow-hidden rounded-[10px] border border-[#e5e1dc] bg-white opacity-50 pointer-events-none">
      <div className="h-[166px] bg-[#ede7dd] max-[620px]:h-[128px]" />
      <div className="p-[13px] pb-[15px] max-[620px]:p-[10px]">
        <div className="flex items-start justify-between gap-1 mb-[10px]">
          <div className="h-4 w-[60%] rounded bg-[#ddd]" />
          <div className="h-[14px] w-9 rounded bg-[#ddd]" />
        </div>
        <div className="h-[10px] w-[90%] rounded bg-[#eee] mb-[6px]" />
        <div className="h-[10px] w-[70%] rounded bg-[#eee]" />
      </div>
    </article>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function Home() {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [price, setPrice] = useState<string>("All prices");
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [priceOpen, setPriceOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // ── Persistent Auth Check ──────────────────────────────────────────────────
  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("tasty_token") : null;
    const headers: HeadersInit = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    fetch(`${API}/api/auth/me`, { credentials: "include", headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.data) {
          setCurrentUser(res.data);
        } else {
          setCurrentUser(null);
        }
      })
      .catch(() => setCurrentUser(null));
  }, []);

  // Update an already-open public menu when a dashboard tab changes data.
  useEffect(() => {
    function handleDataChange(event: StorageEvent) {
      if (event.key !== DATA_CHANGE_KEY) return;
      Promise.all([
        fetch(`${API}/api/categories`).then((r) => r.json() as Promise<{ data: Category[] }>),
        fetch(`${API}/api/menu`).then((r) => r.json() as Promise<{ data: MenuItem[] }>),
      ]).then(([categoriesRes, menuRes]) => {
        setCategories(Array.isArray(categoriesRes.data) ? categoriesRes.data : []);
        setMenuItems(Array.isArray(menuRes.data) ? menuRes.data : []);
      }).catch(() => setError("Could not refresh the menu. Please try again."));
    }

    window.addEventListener("storage", handleDataChange);
    return () => window.removeEventListener("storage", handleDataChange);
  }, []);

  // ── Fetch Menu & Categories ────────────────────────────────────────────────
  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      fetch(`${API}/api/restaurant`).then((r) => r.json() as Promise<{ data: Restaurant }>),
      fetch(`${API}/api/categories`).then((r) => r.json() as Promise<{ data: Category[] }>),
      fetch(`${API}/api/menu`).then((r) => r.json() as Promise<{ data: MenuItem[] }>),
    ])
      .then(([restaurantRes, categoriesRes, menuRes]) => {
        setRestaurant(restaurantRes.data ?? null);
        setCategories(Array.isArray(categoriesRes.data) ? categoriesRes.data : []);
        setMenuItems(Array.isArray(menuRes.data) ? menuRes.data : []);
      })
      .catch(() => setError("Could not connect to the server. Please check that the backend is running."))
      .finally(() => setLoading(false));
  }, []);

  // ── Filtering ──────────────────────────────────────────────────────────────
  const categoryNames = useMemo(
    () => ["All", ...(categories ?? []).map((c) => c.name)],
    [categories],
  );

  const filteredItems = useMemo(() => {
    const q = query.toLowerCase();
    return (menuItems ?? []).filter((item) => {
      const matchesQuery =
        item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
      const matchesCategory = category === "All" || item.category.name === category;
      const matchesPrice =
        price === "All prices" ||
        (price === "Under ₹200" && item.price < 200) ||
        (price === "₹200 – ₹300" && item.price >= 200 && item.price <= 300) ||
        (price === "Above ₹300" && item.price > 300);
      return matchesQuery && matchesCategory && matchesPrice;
    });
  }, [menuItems, category, price, query]);

  const visibleItems = filteredItems;

  // ── Login ──────────────────────────────────────────────────────────────────
  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const form = new FormData(event.currentTarget);
      const response = await fetch(`${API}/api/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          password: form.get("password"),
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        setLoginError(result.error ?? "Invalid login details. Please check your credentials.");
        return;
      }

      if (result.data?.token) {
        localStorage.setItem("tasty_token", result.data.token);
      }
      if (result.data?.user) {
        setCurrentUser(result.data.user);
      }
      setLoginOpen(false);
      window.location.href = result.data.redirectTo;
    } catch {
      setLoginError("Could not connect to server. Is the backend running?");
    } finally {
      setLoginLoading(false);
    }
  }

  // ── Logout ─────────────────────────────────────────────────────────────────
  async function confirmLogout() {
    setLoggingOut(true);
    const token = typeof window !== "undefined" ? localStorage.getItem("tasty_token") : null;
    const headers: HeadersInit = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    try {
      await fetch(`${API}/api/auth/logout`, { method: "POST", credentials: "include", headers });
    } catch { }
    localStorage.removeItem("tasty_token");
    setCurrentUser(null);
    setLoggingOut(false);
    setLogoutConfirmOpen(false);
  }

  const restaurantName = restaurant?.name ?? "Tasty Corner";
  const initials = restaurantName.slice(0, 2).toUpperCase();

  //const inputCls =
  "mt-[6px] block w-full rounded-[7px] border border-[#e5e1dc] p-3 text-[13px] text-[#292524] outline-none transition-colors focus:border-[#e58b45]";




  const inputCls =
    "mt-1.5 block h-[44px] w-full rounded-lg border border-[#e5e1dc] bg-white px-3.5 py-2 text-[13px] font-normal text-[#292524] outline-none transition-all placeholder:text-[12px] placeholder:text-[#a8a29e] focus:border-[#e58b45] focus:ring-2 focus:ring-[#e58b45]/10";


  return (
    <main className="mx-auto min-h-screen w-full max-w-[2000px] overflow-x-clip bg-white">

      {/* ── Topbar ── */}
      <header className="flex h-[86px] items-center justify-between border-b border-[#e5e1dc] px-[clamp(20px,5vw,76px)] max-[620px]:h-[72px]">
        <div className="flex items-center gap-[11px]">
          <div className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-[#e58b45] text-[13px] font-bold tracking-[0.5px] text-white [font-family:Georgia,serif] max-[620px]:h-9 max-[620px]:w-9">
            {initials}
          </div>
          <div>
            <h1 className="m-0 text-[22px] font-bold [font-family:Georgia,serif] max-[620px]:text-[19px]">
              {restaurantName}
            </h1>
          </div>
        </div>

        {/* ── User Auth State in Header ── */}
        {currentUser ? (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href={
                currentUser.role === "OWNER"
                  ? "/dashboard/owner"
                  : "/dashboard/manager"
              }
              className="group flex h-[34px] cursor-pointer items-center gap-1.5 rounded-full bg-[#292524] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#44403c] sm:h-[38px] sm:gap-2 sm:px-3.5 sm:text-[12px]"
            >
              <LayoutDashboard size={13} strokeWidth={2} />
              <span>Dashboard</span>
              <ArrowUpRight
                size={12}
                className="hidden sm:block transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </Link>

            <button
              onClick={() => setLogoutConfirmOpen(true)}
              className="flex h-[34px] items-center gap-1 rounded-md px-1.5 text-[10px] font-medium text-[#a8a29e] transition-colors hover:bg-red-50 hover:text-red-600 sm:h-[38px] sm:px-2 sm:text-[12px]"
            >
              <LogOut size={13} />
              Logout
            </button>
          </div>
        ) : (
          <button
            className="flex cursor-pointer items-center gap-2 rounded-full border border-[#e5e1dc] bg-transparent px-[14px] py-[10px] text-[12px] text-[#292524] transition-colors hover:border-[#e58b45] max-[620px]:px-[11px] max-[620px]:py-2"
            onClick={() => setLoginOpen(true)}
            aria-label="Open login"
          >
            <span aria-hidden="true" className="text-[20px] leading-[12px]">♙</span>
            <span className="max-[620px]:hidden">Owner / Manager login</span>
          </button>
        )}
      </header>

      {/* ── Menu section ── */}
      <section className="px-[clamp(20px,5vw,76px)] pb-3" aria-label="Restaurant menu">

        {/* Error banner */}
        {error && (
          <div className="mb-5 rounded-lg border border-[#fca5a5] bg-[#fef2f2] px-[18px] py-[14px] text-[13px] text-[#b91c1c]">
            ⚠️ {error}
          </div>
        )}

        {/* Sticky Menu Filters */}
        <div className="sticky top-0 z-40 bg-white pt-3 max-[620px]:pt-2">

          {/* Search + Price Filter */}
          <div className="flex items-center gap-2.5 pb-5">

            {/* Search Bar */}
            <label className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-[#eae7e2] bg-white px-3.5 shadow-[0_2px_8px_rgba(41,37,36,0.03)] transition-all focus-within:border-[#d6b18f]">
              <Search size={17} className="shrink-0 text-[#a8a29e]" />

              <input
                className="h-[44px] w-full min-w-0 border-0 bg-transparent text-[13px] text-[#292524] outline-none placeholder:text-[#a8a29e]"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search dishes..."
                aria-label="Search dishes"
              />

              {query && (
                <button
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="shrink-0 text-[#a8a29e] hover:text-[#292524]"
                >
                  <X size={15} />
                </button>
              )}
            </label>

            {/* Custom Price Filter */}
            <div className="relative w-[145px] shrink-0">
              <button
                type="button"
                onClick={() => setPriceOpen(!priceOpen)}
                className="flex h-[46px] w-full items-center justify-between gap-1 rounded-xl border border-[#eae7e2] bg-white px-3 text-[11px] font-medium text-[#57534e] shadow-[0_2px_8px_rgba(41,37,36,0.03)] transition-colors hover:border-[#d6b18f]"
              >
                <span className="min-w-0 truncate text-left">
                  {price}
                </span>
                <ChevronDown
                  size={14}
                  className={`shrink-0 text-[#a8a29e] transition-transform ${priceOpen ? "rotate-180" : ""
                    }`}
                />
              </button>

              {priceOpen && (
                <div className="absolute right-0 top-full z-30 mt-2 w-[170px] overflow-hidden rounded-xl border border-[#eae7e2] bg-white p-1.5 shadow-[0_8px_24px_rgba(41,37,36,0.12)]">
                  {PRICE_RANGES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setPrice(p);
                        setPriceOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-[12px] transition-colors ${price === p
                        ? "bg-[#faf3eb] font-semibold text-[#b8753c]"
                        : "text-[#57534e] hover:bg-[#faf8f5]"
                        }`}
                    >
                      {p}
                      {price === p && (
                        <Check size={14} className="shrink-0 text-[#d98743]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Category pills */}
          <nav
            className="no-scrollbar flex gap-2 overflow-x-auto pb-[18px] max-[620px]:gap-1.5 max-[620px]:pb-3"
            aria-label="Menu categories"
          >
            {categoryNames.map((name) => (
              <button
                key={name}
                onClick={() => setCategory(name)}
                className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-[15px] py-[9px] text-[12px] transition-colors max-[620px]:px-3 max-[620px]:py-[7px] max-[620px]:text-[11px] ${category === name
                  ? "border-[#292524] bg-[#292524] text-white"
                  : "border-[#e5e1dc] bg-white text-[#78716c] hover:border-[#e58b45] hover:bg-[#fff7ed]"
                  }`}
              >
                {name}
              </button>
            ))}
          </nav>

        </div>

        {/* Menu grid */}
        {loading ? (
          <div className="grid grid-cols-4 gap-x-[16px] gap-y-[22px] max-[900px]:grid-cols-3 max-[620px]:grid-cols-2 max-[620px]:gap-x-[10px] max-[620px]:gap-y-[15px]">
            {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : visibleItems.length > 0 ? (
          <div className="grid grid-cols-4 gap-x-[16px] gap-y-[22px] max-[900px]:grid-cols-3 max-[620px]:grid-cols-2 max-[620px]:gap-x-[10px] max-[620px]:gap-y-[15px]">
            {visibleItems.map((item) => (
              <article
                key={item.id}
                className="min-w-0 overflow-hidden rounded-[10px] border border-[#e5e1dc] bg-white"
              >
                {/* Image */}
                <div className="relative h-[166px] overflow-hidden bg-[#f1e9de] max-[620px]:h-[140px]">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      loading="lazy"
                      className="block h-full w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        const fb = e.currentTarget.nextElementSibling as HTMLElement | null;
                        if (fb) fb.style.display = "flex";
                      }}
                    />
                  ) : null}

                  <span
                    className="absolute inset-0 flex items-center justify-center text-[48px] bg-[#f7f4ef]"
                    style={{ display: item.imageUrl ? "none" : "flex" }}
                  >
                    🍽️
                  </span>

                  {/* Premium unavailable overlay */}
                  {!item.isAvailable && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#292524]/55 backdrop-blur-[2px]">
                      <span className="mb-2 rounded-full border border-white/40 bg-white/15 px-3 py-1 text-[9px] font-bold uppercase tracking-[2px] text-white">
                        Currently
                      </span>

                      <span className="text-[15px] font-bold tracking-wide text-white [font-family:Georgia,serif]">
                        Sold Out
                      </span>

                      <span className="mt-1 text-[10px] font-medium tracking-wide text-white/80">
                        Please check back later
                      </span>
                    </div>
                  )}
                </div>

                {/* Card body */}
                <div className="p-[13px] pb-[15px] max-[620px]:p-2 max-[620px]:pb-2">
                  <div className="flex items-start justify-between gap-1">
                    <h3 className="m-0 text-[16px] font-bold leading-[1.15] [font-family:Georgia,serif] max-[620px]:text-[13px]">
                      {item.name}
                    </h3>
                    <strong className="shrink-0 whitespace-nowrap text-[13px] font-bold text-[#e58b45] max-[620px]:text-[11px]">
                      ₹{item.price}
                    </strong>
                  </div>

                  <p className="mb-0 mt-[9px] min-h-[42px] text-[11px] leading-[1.45] text-[#78716c] max-[620px]:mt-1.5 max-[620px]:min-h-[36px] max-[620px]:text-[10px]">
                    {item.description}
                  </p>

                  <div className="mt-2 max-[620px]:mt-1.5">
                    <span className="inline-block rounded-full bg-[#f4efe7] px-2 py-[2px] text-[10px] font-semibold uppercase tracking-[0.5px] text-[#78716c] max-[620px]:px-1.5 max-[620px]:text-[9px]">
                      {item.category?.name}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          /* Empty state */
          <div className="relative overflow-hidden rounded-xl border border-[#e9e2d8] bg-[#faf8f5] px-5 py-14 text-center max-[620px]:py-11">

            {/* Decorative background circles */}
            <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[#e58b45]/[0.06]" />
            <div className="pointer-events-none absolute -bottom-16 -left-12 h-40 w-40 rounded-full bg-[#6e8453]/[0.06]" />

            <div className="relative mx-auto flex h-[68px] w-[68px] items-center justify-center rounded-full border border-[#e9dfd2] bg-white shadow-sm">
              <span className="text-[30px] text-[#a18b72]">⌕</span>
            </div>

            <div className="relative mt-5">
              <span className="text-[9px] font-bold uppercase tracking-[3px] text-[#b28a63]">
                Nothing to serve
              </span>

              <h3 className="mb-0 mt-2 text-[23px] font-bold leading-tight text-[#292524] [font-family:Georgia,serif] max-[620px]:text-[21px]">
                No dishes found
              </h3>

              <p className="mx-auto mb-0 mt-2 max-w-[280px] text-[12px] leading-[1.7] text-[#78716c]">
                We couldn't find any dishes matching your selection. Try exploring another category or adjusting your search.
              </p>
            </div>

            <div className="relative mx-auto mt-6 flex w-fit items-center gap-2">
              <span className="h-px w-7 bg-[#dfd2c1]" />
              <span className="text-[9px] font-medium uppercase tracking-[2px] text-[#a18b72]">
                Fresh flavours await
              </span>
              <span className="h-px w-7 bg-[#dfd2c1]" />
            </div>
          </div>
        )}
      </section>

      {/* ── Login modal ── */}
      {loginOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-5 bg-[rgba(32,27,21,0.67)] max-[620px]:p-3"
          role="presentation"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setLoginOpen(false); }}
        >
          <div
            className="relative w-full max-w-[400px] rounded-[14px] bg-white p-8 shadow-[0_25px_80px_rgba(0,0,0,0.2)] max-[620px]:max-w-[420px] max-[620px]:rounded-[12px] max-[620px]:p-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-heading"
          >
            {/* Close */}
            <button
              onClick={() => setLoginOpen(false)}
              aria-label="Close login"
              className="absolute right-[18px] top-[17px] cursor-pointer border-0 bg-transparent p-0 text-[25px] leading-none text-[#78716c] max-[620px]:right-3 max-[620px]:top-3"
            >
              <X size={20} strokeWidth={2.2} />
            </button>

            {/* Login error */}
            {loginError && (
              <div className="mb-3 rounded-[7px] border border-[#fca5a5] bg-[#fef2f2] px-[14px] py-[10px] text-[12px] text-[#b91c1c]">
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} className="grid gap-3.5">
              <label className="text-[12px] font-semibold text-[#292524]">
                Name
                <input name="name" placeholder="e.g. Demo Owner" className={inputCls} />
              </label>

              <label className="text-[12px] font-semibold text-[#292524]">
                Email address
                <input name="email" type="email" required placeholder="owner@tastycorner.demo" className={inputCls} />
              </label>

              <label className="text-[12px] font-semibold text-[#292524]">
                Phone number
                <input name="phone" required inputMode="numeric" placeholder="9876543210" className={inputCls} />
              </label>

              <label className="text-[12px] font-semibold text-[#292524]">
                Password
                <div className="relative">
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    className={`${inputCls} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#78716c] transition-colors hover:text-[#292524]"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={loginLoading}
                className="mt-1 flex h-[44px] cursor-pointer items-center justify-between rounded-lg border-0 bg-[#e58b45] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#d4793a] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loginLoading ? "Signing in…" : "Sign in"} <span>→</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── Logout confirmation modal ── */}
      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4 bg-[rgba(32,27,21,0.67)]"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !loggingOut) setLogoutConfirmOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-[380px] rounded-[14px] bg-white p-6 shadow-[0_25px_80px_rgba(0,0,0,0.2)] max-[620px]:p-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="home-logout-confirm-title"
          >
            {/* Close */}
            <button
              onClick={() => {
                if (!loggingOut) setLogoutConfirmOpen(false);
              }}
              disabled={loggingOut}
              aria-label="Close modal"
              className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full text-[#78716c] transition-colors hover:bg-[#faf8f5] hover:text-[#292524] disabled:opacity-50"
            >
              <X size={18} strokeWidth={2.2} />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 border border-red-100">
                <LogOut size={22} strokeWidth={2} />
              </div>

              <h3
                id="home-logout-confirm-title"
                className="text-[19px] font-bold text-[#292524] [font-family:Georgia,serif]"
              >
                Confirm Logout
              </h3>

              <p className="mt-2 text-[13px] leading-relaxed text-[#78716c]">
                Are you sure you want to log out? You will need to sign in again to access the dashboard.
              </p>

              <div className="mt-6 flex w-full items-center gap-2.5">
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={() => setLogoutConfirmOpen(false)}
                  className="flex-1 rounded-[8px] border border-[#e5e1dc] bg-white py-2.5 text-[12px] font-semibold text-[#57534e] transition-colors hover:bg-[#faf8f5] hover:text-[#292524] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={confirmLogout}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-[8px] bg-red-600 py-2.5 text-[12px] font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loggingOut ? <RefreshCw className="animate-spin" size={13} /> : <LogOut size={13} />}
                  <span>{loggingOut ? "Logging out…" : "Log out"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
