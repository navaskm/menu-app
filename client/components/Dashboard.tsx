"use client";
import { useEffect, useState, useMemo, useRef, FormEvent, ChangeEvent } from "react";
import Link from "next/link";
import { Plus, Edit2, Trash2, CheckCircle2, XCircle, ArrowLeft, LogOut, RefreshCw, X, Camera, Upload, Loader2, Utensils, CheckCircle, Layers, Users, ArrowUp, ArrowDown, LayoutGrid, Check, Sparkles, AlertCircle } from "lucide-react";

export type Role = "OWNER" | "MANAGER";

type User = { id: string; name: string; role: string; email: string; phone: string };
type Category = { id: string; name: string; description: string | null };
type MenuItem = {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  imageKey?: string | null;
  isAvailable: boolean;
  categoryId: string;
  category: { id: string; name: string };
  displayTable?: number | null;
  tableOrder?: number | null;
};
type Manager = { id: string; name: string; email: string; phone: string; password?: string; createdAt: string };

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const DATA_CHANGE_KEY = "tasty-data-change";

interface DashboardProps {
  role: Role;
}

export default function Dashboard({ role }: DashboardProps) {
  const isOwner = role === "OWNER";
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<"menu" | "tables" | "categories" | "managers">("menu");

  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [managers, setManagers] = useState<Manager[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savingItem, setSavingItem] = useState(false);
  const [savingCategory, setSavingCategory] = useState(false);
  const [savingManager, setSavingManager] = useState(false);

  // Table management states
  const [addTableModalOpen, setAddTableModalOpen] = useState(false);
  const [targetTableForAdd, setTargetTableForAdd] = useState<1 | 2 | 3 | null>(null);
  const [tableSearchQuery, setTableSearchQuery] = useState("");
  const [assigningTable, setAssigningTable] = useState(false);

  // Computed display tables (Max 6 products per table)
  const table1Items = useMemo(
    () => menuItems.filter((i) => i.displayTable === 1).sort((a, b) => (a.tableOrder ?? 999) - (b.tableOrder ?? 999)),
    [menuItems]
  );
  const table2Items = useMemo(
    () => menuItems.filter((i) => i.displayTable === 2).sort((a, b) => (a.tableOrder ?? 999) - (b.tableOrder ?? 999)),
    [menuItems]
  );
  const table3Items = useMemo(
    () => menuItems.filter((i) => i.displayTable === 3).sort((a, b) => (a.tableOrder ?? 999) - (b.tableOrder ?? 999)),
    [menuItems]
  );
  const unassignedItems = useMemo(
    () => menuItems.filter((i) => !i.displayTable || i.displayTable < 1 || i.displayTable > 3),
    [menuItems]
  );
  const filteredUnassignedItems = useMemo(() => {
    const query = tableSearchQuery.trim().toLowerCase();
    if (!query) return unassignedItems;
    return unassignedItems.filter(
      (item) => item.name.toLowerCase().includes(query) || item.category?.name.toLowerCase().includes(query),
    );
  }, [tableSearchQuery, unassignedItems]);

  // Deleting row states
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);
  const [deletingManagerId, setDeletingManagerId] = useState<string | null>(null);

  // Modal states
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string>("");
  const [uploadedImageKey, setUploadedImageKey] = useState<string>("");
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);

  const [managerModalOpen, setManagerModalOpen] = useState(false);
  const [editingManager, setEditingManager] = useState<Manager | null>(null);

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Helper for auth headers
  const getHeaders = (hasBody = false): HeadersInit => {
    const token = typeof window !== "undefined" ? localStorage.getItem("tasty_token") : null;
    const h: Record<string, string> = {};
    if (token) h["Authorization"] = `Bearer ${token}`;
    if (hasBody) h["Content-Type"] = "application/json";
    return h;
  };

  // ── Initial Auth & Data Load ────────────────────────────────────────────────
  useEffect(() => {
    fetch(`${API}/api/auth/me`, { credentials: "include", headers: getHeaders() })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((res: { data: User }) => {
        if (role === "OWNER" && res.data.role !== "OWNER") {
          window.location.href = "/dashboard/manager";
          return;
        }
        setUser(res.data);
        loadAllData();
      })
      .catch(() => {
        window.location.href = "/";
      });
  }, [role]);

  async function loadAllData(showLoading = true) {
    if (showLoading) setLoading(true);
    setActionError(null);
    try {
      const promises: [Promise<any>, Promise<any>, Promise<any>?] = [
        fetch(`${API}/api/menu`).then((r) => r.json()),
        fetch(`${API}/api/categories`).then((r) => r.json()),
      ];
      if (isOwner) {
        promises.push(
          fetch(`${API}/api/managers`, { credentials: "include", headers: getHeaders() }).then((r) => r.json())
        );
      }
      const [menuRes, catRes, manRes] = await Promise.all(promises);
      setMenuItems(Array.isArray(menuRes?.data) ? menuRes.data : []);
      setCategories(Array.isArray(catRes?.data) ? catRes.data : []);
      if (isOwner && manRes) {
        setManagers(Array.isArray(manRes.data) ? manRes.data : []);
      }
    } catch {
      setActionError("Failed to load dashboard data");
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  // Keep other open dashboard tabs in sync without reloading this page.
  useEffect(() => {
    function handleDataChange(event: StorageEvent) {
      if (event.key === DATA_CHANGE_KEY) loadAllData();
    }

    window.addEventListener("storage", handleDataChange);
    return () => window.removeEventListener("storage", handleDataChange);
  }, [role]);

  function broadcastDataChange() {
    localStorage.setItem(DATA_CHANGE_KEY, String(Date.now()));
  }

  // ── Logout ──────────────────────────────────────────────────────────────────
  async function confirmLogout() {
    setLoggingOut(true);
    try {
      await fetch(`${API}/api/auth/logout`, { method: "POST", credentials: "include", headers: getHeaders() });
    } catch { }
    localStorage.removeItem("tasty_token");
    window.location.href = "/";
  }

  // ── Table Management Handlers ──────────────────────────────────────────────
  async function handleAssignToTable(itemId: string, table: 1 | 2 | 3 | null, tableOrder?: number) {
    setAssigningTable(true);
    setActionError(null);
    try {
      const res = await fetch(`${API}/api/menu/tables/assign`, {
        method: "PUT",
        credentials: "include",
        headers: getHeaders(true),
        body: JSON.stringify({ itemId, displayTable: table, tableOrder }),
      });
      if (!res.ok) {
        const err = await res.json();
        setActionError(err.error ?? "Failed to update table assignment");
        return;
      }
      await loadAllData(false);
      broadcastDataChange();
      setAddTableModalOpen(false);
      setTargetTableForAdd(null);
      setTableSearchQuery("");
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Could not connect to server");
    } finally {
      setAssigningTable(false);
    }
  }

  async function handleReorderTable(table: 1 | 2 | 3, newOrderItems: MenuItem[]) {
    setAssigningTable(true);
    setActionError(null);
    try {
      const itemIds = newOrderItems.map((i) => i.id);
      const res = await fetch(`${API}/api/menu/tables/reorder`, {
        method: "PUT",
        credentials: "include",
        headers: getHeaders(true),
        body: JSON.stringify({ table, itemIds }),
      });
      if (!res.ok) {
        const err = await res.json();
        setActionError(err.error ?? "Failed to reorder table");
        return;
      }
      await loadAllData(false);
      broadcastDataChange();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Could not connect to server");
    } finally {
      setAssigningTable(false);
    }
  }

  function moveItemInTable(table: 1 | 2 | 3, index: number, direction: "up" | "down") {
    const currentItems = table === 1 ? [...table1Items] : table === 2 ? [...table2Items] : [...table3Items];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= currentItems.length) return;
    const temp = currentItems[index];
    currentItems[index] = currentItems[targetIndex];
    currentItems[targetIndex] = temp;
    handleReorderTable(table, currentItems);
  }

  async function handleRemoveFromTable(itemId: string) {
    await handleAssignToTable(itemId, null);
  }

  function openAddItemModal() {
    setEditingItem(null);
    setUploadedImageUrl("");
    setUploadedImageKey("");
    setPendingImageFile(null);
    setUploadError(null);
    setActionError(null);
    setItemModalOpen(true);
  }

  function openEditItemModal(item: MenuItem) {
    setEditingItem(item);
    setUploadedImageUrl(item.imageUrl ?? "");
    setUploadedImageKey(item.imageKey ?? "");
    setPendingImageFile(null);
    setUploadError(null);
    setActionError(null);
    setItemModalOpen(true);
  }

  function closeItemModal() {
    setItemModalOpen(false);
    setEditingItem(null);
    setUploadedImageUrl("");
    setUploadedImageKey("");
    setPendingImageFile(null);
    setUploadError(null);
    setActionError(null);
  }

  async function handleImageFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setUploadError("Please select a valid image file (JPG, PNG, WebP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Image size must be less than 5MB.");
      return;
    }

    setUploadError(null);
    setPendingImageFile(file);
    setUploadedImageUrl(URL.createObjectURL(file));
    setUploadedImageKey("");
    e.target.value = "";
  }

  // ── Menu Item Actions ───────────────────────────────────────────────────────
  async function handleSaveItem(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setActionError(null);
    const form = new FormData(e.currentTarget);
    if (!uploadedImageUrl && !pendingImageFile) {
      setActionError("Please add a dish image (take photo or upload).");
      return;
    }

    try {
      setSavingItem(true);
      let imageUrl = uploadedImageUrl || (form.get("imageUrl") as string)?.trim();
      let imageKey = uploadedImageKey || (form.get("imageKey") as string)?.trim() || null;

      if (pendingImageFile) {
        setUploadingImage(true);
        const data = new FormData();
        data.append("file", pendingImageFile);
        const token = typeof window !== "undefined" ? localStorage.getItem("tasty_token") : null;
        const headers: Record<string, string> = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;
        const uploadRes = await fetch(`${API}/api/uploads`, {
          method: "POST",
          credentials: "include",
          headers,
          body: data,
        });
        const uploadJson = await uploadRes.json();
        if (!uploadRes.ok) throw new Error(uploadJson.error ?? "Failed to upload image");
        imageUrl = uploadJson.data.url;
        imageKey = uploadJson.data.key || null;
      }

      const rawTable = form.get("displayTable") as string;
      const displayTable = rawTable && rawTable !== "none" ? parseInt(rawTable, 10) : null;

      const payload = {
        name: form.get("name") as string,
        categoryId: form.get("categoryId") as string,
        price: parseFloat(form.get("price") as string),
        description: form.get("description") as string,
        imageUrl,
        imageKey,
        isAvailable: form.get("isAvailable") === "true",
        displayTable,
      };

      const url = editingItem ? `${API}/api/menu/${editingItem.id}` : `${API}/api/menu`;
      const method = editingItem ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: getHeaders(true),
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        setActionError(err.error ?? "Failed to save menu item");
        return;
      }

      await loadAllData();
      closeItemModal();
      broadcastDataChange();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "An error occurred while saving the menu item");
    } finally {
      setUploadingImage(false);
      setSavingItem(false);
    }
  }

  async function handleDeleteItem(id: string) {
    if (!confirm("Are you sure you want to delete this menu item?")) return;
    setDeletingItemId(id);
    try {
      const res = await fetch(`${API}/api/menu/${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error();
      setMenuItems((prev) => prev.filter((item) => item.id !== id));
      broadcastDataChange();
    } catch {
      setActionError("Failed to delete menu item");
    } finally {
      setDeletingItemId(null);
    }
  }

  async function handleToggleAvailability(item: MenuItem) {
    try {
      const res = await fetch(`${API}/api/menu/${item.id}/availability`, {
        method: "PATCH",
        credentials: "include",
        headers: getHeaders(true),
        body: JSON.stringify({ isAvailable: !item.isAvailable }),
      });
      if (!res.ok) throw new Error();
      const result = (await res.json()) as { data: { isAvailable: boolean } };
      setMenuItems((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, isAvailable: result.data.isAvailable } : m)),
      );
      broadcastDataChange();
    } catch {
      setActionError("Failed to toggle availability");
    }
  }

  // ── Category Actions ────────────────────────────────────────────────────────
  async function handleSaveCategory(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setActionError(null);
    const form = new FormData(e.currentTarget);
    const desc = form.get("description");
    const payload = {
      name: form.get("name") as string,
      description: typeof desc === "string" && desc.trim() ? desc.trim() : (editingCat?.description ?? null),
    };

    try {
      setSavingCategory(true);
      const url = editingCat ? `${API}/api/categories/${editingCat.id}` : `${API}/api/categories`;
      const method = editingCat ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: getHeaders(true),
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        setActionError(err.error ?? "Failed to save category");
        return;
      }

      const result = (await res.json()) as { data: Category };
      setCategories((prev) =>
        editingCat
          ? prev.map((category) => (category.id === editingCat.id ? result.data : category))
          : [result.data, ...prev],
      );
      if (editingCat && editingCat.name !== result.data.name) {
        setMenuItems((prev) =>
          prev.map((item) =>
            item.categoryId === result.data.id
              ? { ...item, category: { ...item.category, name: result.data.name } }
              : item,
          ),
        );
      }
      setCatModalOpen(false);
      setEditingCat(null);
      broadcastDataChange();
    } catch {
      setActionError("An error occurred while saving the category");
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleDeleteCategory(id: string) {
    if (!confirm("Are you sure you want to delete this category?")) return;
    setDeletingCategoryId(id);
    try {
      const res = await fetch(`${API}/api/categories/${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: getHeaders(),
      });
      if (!res.ok) {
        const err = await res.json();
        setActionError(err.error ?? "Cannot delete category");
        return;
      }
      setCategories((prev) => prev.filter((category) => category.id !== id));
      broadcastDataChange();
    } catch {
      setActionError("Failed to delete category");
    } finally {
      setDeletingCategoryId(null);
    }
  }

  // ── Manager Actions (Owner Only) ────────────────────────────────────────────
  async function handleSaveManager(e: FormEvent<HTMLFormElement>) {
    if (!isOwner) return;
    e.preventDefault();
    setActionError(null);
    const form = new FormData(e.currentTarget);

    try {
      setSavingManager(true);
      if (editingManager) {
        const payload = {
          name: (form.get("name") as string)?.trim() ?? "",
          email: (form.get("email") as string)?.trim(),
          phone: (form.get("phone") as string)?.trim(),
          password: (form.get("password") as string)?.trim() ?? "",
        };

        const res = await fetch(`${API}/api/managers/${editingManager.id}`, {
          method: "PUT",
          credentials: "include",
          headers: getHeaders(true),
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const err = await res.json();
          setActionError(err.error ?? "Failed to update manager");
          return;
        }
        const result = (await res.json()) as { data: Manager };
        setManagers((prev) => prev.map((manager) => (manager.id === editingManager.id ? result.data : manager)));
      } else {
        const payload = {
          email: (form.get("email") as string)?.trim(),
          phone: (form.get("phone") as string)?.trim(),
        };

        const res = await fetch(`${API}/api/managers`, {
          method: "POST",
          credentials: "include",
          headers: getHeaders(true),
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const err = await res.json();
          setActionError(err.error ?? "Failed to create manager");
          return;
        }
        const result = (await res.json()) as { data: Manager };
        setManagers((prev) => [result.data, ...prev]);
      }

      setManagerModalOpen(false);
      setEditingManager(null);
      broadcastDataChange();
    } catch {
      setActionError("An error occurred while saving manager");
    } finally {
      setSavingManager(false);
    }
  }

  async function handleDeleteManager(id: string) {
    if (!isOwner) return;
    if (!confirm("Are you sure you want to delete this manager?")) return;
    setDeletingManagerId(id);
    try {
      const res = await fetch(`${API}/api/managers/${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: getHeaders(),
      });
      if (!res.ok) throw new Error();
      setManagers((prev) => prev.filter((manager) => manager.id !== id));
      broadcastDataChange();
    } catch {
      setActionError("Failed to delete manager");
    } finally {
      setDeletingManagerId(null);
    }
  }

  const availableCount = menuItems.filter((i) => i.isAvailable).length;
  const inputClass = "w-full rounded-[7px] border border-[#e5e1dc] p-3 text-[13px] text-[#292524] outline-none focus:border-[#e58b45]";

  return (
    <main className="min-h-screen bg-[#faf8f5] px-[clamp(20px,5vw,60px)] max-w-[2000px] py-3">
      {/* Header */}
      <header className="relative mb-8 border-b border-[#e5e1dc] pb-3">

        {/* Top row: Role + Actions */}
        <div className="mb-4 flex items-center justify-between gap-2 md:mb-2">

          {/* Role badge */}
          <span
            className={`shrink-0 rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white ${isOwner ? "bg-[#e58b45]" : "bg-[#6e8453]"
              }`}
          >
            {isOwner ? "Owner" : "Manager"}
          </span>

          {/* Actions: Top right */}
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="flex items-center gap-1.5 rounded-full border border-[#e5e1dc] bg-white px-3 py-2 text-[11px] font-semibold text-[#292524] transition-colors hover:border-[#e58b45] hover:bg-[#fff7ed] md:px-4 md:text-[12px]"
            >
              <ArrowLeft size={14} />
              <span className="max-[380px]:hidden">Public Menu</span>
              <span className="min-[381px]:hidden">Menu</span>
            </Link>

            <button
              onClick={() => setLogoutConfirmOpen(true)}
              className="flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium text-[#a8a29e] transition-colors hover:bg-red-50 hover:text-red-600 md:text-[12px]"
            >
              <LogOut size={13} />
              Logout
            </button>
          </div>
        </div>

        {/* Greeting */}
        <div>
          <p className="text-[11px] font-medium text-[#a8a29e]">
            Restaurant Dashboard
          </p>

          <h1 className="m-0 text-[26px] font-bold tracking-tight text-[#292524] [font-family:Georgia,serif] md:text-[34px]">
            Hi, {user?.name ?? "Manager"}
          </h1>

          <p className="text-[13px] leading-relaxed text-[#78716c]">
            {isOwner
              ? "Manage dishes, categories, and managers for your restaurant."
              : "Update dishes, categories, and availability for today's service."}
          </p>
        </div>

      </header>

      {/* Stat Cards */}
      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">

        <div className="rounded-xl border border-[#eae7e2] bg-white p-3.5 shadow-[0_2px_8px_rgba(41,37,36,0.03)] sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#78716c] sm:text-xs">Total Items</span>
            <div className="grid size-8 place-items-center rounded-lg bg-[#fff3e8]">
              <Utensils size={15} className="text-[#d98743]" />
            </div>
          </div>
          <strong className="block text-[27px] font-bold leading-none text-[#292524] [font-family:Georgia,serif] sm:text-[32px]">
            {menuItems.length}
          </strong>
          <p className="mt-2 text-[10px] text-[#a8a29e] sm:text-[11px]">
            Across all categories
          </p>
        </div>

        <div className="rounded-xl border border-[#eae7e2] bg-white p-3.5 shadow-[0_2px_8px_rgba(41,37,36,0.03)] sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#78716c] sm:text-xs">Available Today</span>
            <div className="grid size-8 place-items-center rounded-lg bg-[#edf4e8]">
              <CheckCircle size={15} className="text-[#6e8453]" />
            </div>
          </div>
          <strong className="block text-[27px] font-bold leading-none text-[#292524] [font-family:Georgia,serif] sm:text-[32px]">
            {availableCount}
          </strong>
          <p className="mt-2 text-[10px] text-[#a8a29e] sm:text-[11px]">
            {menuItems.length - availableCount} unavailable
          </p>
        </div>

        <div className="rounded-xl border border-[#eae7e2] bg-white p-3.5 shadow-[0_2px_8px_rgba(41,37,36,0.03)] sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#78716c] sm:text-xs">Categories</span>
            <div className="grid size-8 place-items-center rounded-lg bg-[#f1effb]">
              <Layers size={15} className="text-[#8272b5]" />
            </div>
          </div>
          <strong className="block text-[27px] font-bold leading-none text-[#292524] [font-family:Georgia,serif] sm:text-[32px]">
            {categories.length}
          </strong>
          <p className="mt-2 text-[10px] text-[#a8a29e] sm:text-[11px]">
            Active sections
          </p>
        </div>

        {isOwner && (
          <div className="rounded-xl border border-[#eae7e2] bg-white p-3.5 shadow-[0_2px_8px_rgba(41,37,36,0.03)] sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#78716c] sm:text-xs">Managers</span>
              <div className="grid size-8 place-items-center rounded-lg bg-[#eaf1f5]">
                <Users size={15} className="text-[#66869a]" />
              </div>
            </div>
            <strong className="block text-[27px] font-bold leading-none text-[#292524] [font-family:Georgia,serif] sm:text-[32px]">
              {managers.length}
            </strong>
            <p className="mt-2 text-[10px] text-[#a8a29e] sm:text-[11px]">
              Staff accounts
            </p>
          </div>
        )}
      </section>

      {/* Tab Navigation */}
      <div className="mx-auto mb-6 pb-3">

        {/* Tabs */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

          <div className="flex w-full gap-2 overflow-x-auto pb-1 scrollbar-hide sm:w-auto sm:pb-0">
            <button
              onClick={() => setActiveTab("menu")}
              className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-semibold transition-colors sm:px-5 sm:text-[13px] ${activeTab === "menu"
                ? "bg-[#292524] text-white"
                : "bg-white text-[#78716Fc] hover:bg-[#fff7ed]"
                }`}
            >
              Menu Items ({menuItems.length})
            </button>

            <button
              onClick={() => setActiveTab("categories")}
              className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-semibold transition-colors sm:px-5 sm:text-[13px] ${activeTab === "categories"
                ? "bg-[#292524] text-white"
                : "bg-white text-[#78716c] hover:bg-[#fff7ed]"
                }`}
            >
              Categories ({categories.length})
            </button>

            <button
              onClick={() => setActiveTab("tables")}
              className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-semibold transition-colors sm:px-5 sm:text-[13px] ${activeTab === "tables"
                ? "bg-[#292524] text-white"
                : "bg-white text-[#78716c] hover:bg-[#fff7ed]"
                }`}
            >
              Priority ({table1Items.length + table2Items.length + table3Items.length}/18)
            </button>

            {isOwner && (
              <button
                onClick={() => setActiveTab("managers")}
                className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-semibold transition-colors sm:px-5 sm:text-[13px] ${activeTab === "managers"
                  ? "bg-[#292524] text-white"
                  : "bg-white text-[#78716c] hover:bg-[#fff7ed]"
                  }`}
              >
                Managers ({managers.length})
              </button>
            )}
          </div>

          {/* Action Buttons */}
          <div className="w-full shrink-0 sm:w-auto">

            {activeTab === "menu" && (
              <button
                onClick={openAddItemModal}
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#e58b45] px-4 py-2.5 text-[12px] font-bold text-white transition-colors hover:bg-[#d4793a] sm:w-auto"
              >
                <Plus size={16} /> Add Menu Item
              </button>
            )}

            {activeTab === "tables" && (
              <button
                onClick={() => {
                  setActionError(null);
                  setTableSearchQuery("");
                  // choose the first table that has space
                  const firstAvailable = (table1Items.length < 6 ? 1 : table2Items.length < 6 ? 2 : table3Items.length < 6 ? 3 : 1) as 1 | 2 | 3;
                  setTargetTableForAdd(firstAvailable);
                  setAddTableModalOpen(true);
                }}
                disabled={table1Items.length >= 6 && table2Items.length >= 6 && table3Items.length >= 6}
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#e58b45] px-4 py-2.5 text-[12px] font-bold text-white transition-colors hover:bg-[#d4793a] disabled:opacity-50 sm:w-auto"
              >
                <Plus size={16} /> Assign Dish to Table
              </button>
            )}

            {addTableModalOpen && targetTableForAdd !== null && (
              <div className="fixed inset-0 z-50 grid place-items-center bg-[rgba(32,27,21,0.67)] p-4">
                <div className="relative flex max-h-[min(680px,calc(100vh-2rem))] w-full max-w-[560px] flex-col rounded-[14px] bg-white p-5 shadow-xl sm:p-6">
                  <button
                    type="button"
                    onClick={() => {
                      setAddTableModalOpen(false);
                      setTargetTableForAdd(null);
                      setTableSearchQuery("");
                      setActionError(null);
                    }}
                    disabled={assigningTable}
                    className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#faf8f5] text-[#78716c] transition-all hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                    aria-label="Close add dish modal"
                  >
                    <X size={20} strokeWidth={2.2} />
                  </button>

                  <h2 className="pr-10 text-xl font-bold text-[#292524] [font-family:Georgia,serif]">
                    Add Dish to Table {targetTableForAdd}
                  </h2>
                  <p className="mt-1 text-[12px] text-[#78716c]">
                    Choose an unassigned dish. This table has {(targetTableForAdd === 1 ? table1Items : targetTableForAdd === 2 ? table2Items : table3Items).length} of 6 slots filled.
                  </p>

                  <input
                    type="search"
                    value={tableSearchQuery}
                    onChange={(event) => setTableSearchQuery(event.target.value)}
                    placeholder="Search unassigned dishes..."
                    className={`${inputClass} mt-4`}
                    autoFocus
                  />

                  {actionError && <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-[12px] text-red-700">{actionError}</div>}

                  <div className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
                    {filteredUnassignedItems.length === 0 ? (
                      <div className="py-10 text-center text-[13px] text-[#78716c]">
                        {unassignedItems.length === 0 ? "No unassigned dishes available." : "No dishes match your search."}
                      </div>
                    ) : filteredUnassignedItems.map((dish) => (
                      <button
                        key={dish.id}
                        type="button"
                        disabled={assigningTable}
                        onClick={() => handleAssignToTable(dish.id, targetTableForAdd)}
                        className="flex w-full items-center gap-3 rounded-xl border border-[#eae7e2] bg-[#faf8f5]/50 p-2.5 text-left transition-colors hover:border-[#e58b45] hover:bg-[#fff7ed] disabled:cursor-wait disabled:opacity-60"
                      >
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#eae7e2] bg-white">
                          {dish.imageUrl ? <img src={dish.imageUrl} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center text-lg">🍔</div>}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-bold text-[#292524]">{dish.name}</p>
                          <p className="mt-0.5 text-[11px] text-[#78716c]">{dish.category?.name ?? "Dish"} · ₹{dish.price}</p>
                        </div>
                        <Plus size={17} className="shrink-0 text-[#e58b45]" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "categories" && (
              <button
                onClick={() => {
                  setActionError(null);
                  setEditingCat(null);
                  setCatModalOpen(true);
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#e58b45] px-4 py-2.5 text-[12px] font-bold text-white transition-colors hover:bg-[#d4793a] sm:w-auto"
              >
                <Plus size={16} /> Add Category
              </button>
            )}

            {isOwner && activeTab === "managers" && (
              <button
                onClick={() => {
                  setActionError(null);
                  setEditingManager(null);
                  setManagerModalOpen(true);
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#e58b45] px-4 py-2.5 text-[12px] font-bold text-white transition-colors hover:bg-[#d4793a] sm:w-auto"
              >
                <Plus size={16} /> Add Manager
              </button>
            )}

          </div>
        </div>
      </div>

      {/* Error alert */}
      {actionError && !itemModalOpen && !catModalOpen && !managerModalOpen && (
        <div className="mx-auto mb-6 rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-700 flex justify-between items-center">
          <span>⚠️ {actionError}</span>
          <button onClick={() => setActionError(null)} className="font-bold text-red-800">×</button>
        </div>
      )}

      {/* Main Content Area */}
      <div className="mx-auto">
        {loading ? (
          <div className="py-20 text-center text-[#78716c] flex items-center justify-center gap-2">
            <RefreshCw className="animate-spin" size={18} /> Loading data...
          </div>
        ) : (
          <>
            {/* ── MENU ITEMS TAB ────────────────────────────────────────────── */}
            {activeTab === "menu" && (
              <div className="overflow-hidden rounded-[12px] border border-[#e5e1dc] bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead className="border-b border-[#e5e1dc] bg-[#faf8f5] text-[11px] font-bold uppercase tracking-wider text-[#78716c]">
                      <tr>
                        <th className="px-4 py-3.5">Dish</th>
                        <th className="px-4 py-3.5">Category</th>
                        <th className="px-4 py-3.5">Price</th>
                        <th className="px-4 py-3.5">Availability</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5e1dc]">
                      {menuItems.map((item) => {
                        const isDeleting = deletingItemId === item.id;
                        return (
                          <tr
                            key={item.id}
                            className={`transition-all duration-300 ${isDeleting
                              ? "animate-delete-row border-l-4 border-l-red-500 shadow-[inset_0_1px_0_rgba(239,68,68,0.2),inset_0_-1px_0_rgba(239,68,68,0.2)] select-none"
                              : "hover:bg-[#faf8f5] transition-colors"
                              }`}
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md">
                                  {item.imageUrl ? (
                                    <img
                                      src={item.imageUrl}
                                      alt=""
                                      className={`h-10 w-10 rounded-md object-cover transition-opacity ${isDeleting ? "opacity-40 grayscale" : ""
                                        }`}
                                    />
                                  ) : (
                                    <div
                                      className={`grid h-10 w-10 place-items-center rounded-md bg-[#faf8f5] text-lg transition-opacity ${isDeleting ? "opacity-40" : ""
                                        }`}
                                    >
                                      🍔
                                    </div>
                                  )}
                                  {isDeleting && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-red-950/40 backdrop-blur-[1px]">
                                      <Loader2 size={16} className="animate-spin text-red-200" />
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`font-bold transition-all ${isDeleting
                                        ? "text-red-700/80 line-through decoration-red-400"
                                        : "text-[#292524]"
                                        }`}
                                    >
                                      {item.name}
                                    </span>
                                    {item.displayTable ? (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200">
                                        Table {item.displayTable} (#{item.tableOrder ?? "-"})
                                      </span>
                                    ) : null}
                                    {isDeleting && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 animate-pulse tracking-wide uppercase">
                                        Deleting...
                                      </span>
                                    )}
                                  </div>
                                  <p
                                    className={`line-clamp-1 text-[11px] max-w-[320px] transition-colors ${isDeleting ? "text-red-400 line-through" : "text-[#78716c]"
                                      }`}
                                  >
                                    {item.description}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${isDeleting
                                  ? "bg-red-100/60 text-red-600 line-through"
                                  : "bg-[#faf8f5] text-[#78716c]"
                                  }`}
                              >
                                {item.category?.name}
                              </span>
                            </td>
                            <td
                              className={`px-4 py-3 font-bold transition-colors ${isDeleting ? "text-red-400 line-through" : "text-[#e58b45]"
                                }`}
                            >
                              ₹{item.price}
                            </td>
                            <td className="px-4 py-3">
                              <button
                                disabled={isDeleting}
                                onClick={() => handleToggleAvailability(item)}
                                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${item.isAvailable
                                  ? "bg-green-50 text-green-700 hover:bg-green-100"
                                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                  } ${isDeleting ? "opacity-40 cursor-not-allowed pointer-events-none" : ""}`}
                              >
                                {item.isAvailable ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                                {item.isAvailable ? "Available" : "Unavailable"}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-right">
                              {isDeleting ? (
                                <div className="inline-flex items-center gap-2 rounded-full border border-red-200/90 bg-white/90 px-3 py-1.5 text-[11px] font-bold text-red-600 shadow-[0_2px_8px_rgba(239,68,68,0.18)] backdrop-blur-sm">
                                  <span className="relative flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-red-600"></span>
                                  </span>
                                  <Loader2 size={13} className="animate-spin text-red-600" />
                                  <span className="tracking-wide">Deleting...</span>
                                </div>
                              ) : (
                                <div className="flex justify-end gap-2">
                                  <button
                                    onClick={() => openEditItemModal(item)}
                                    className="rounded p-1.5 text-[#78716c] hover:bg-[#fff7ed] hover:text-[#e58b45]"
                                    title="Edit"
                                  >
                                    <Edit2 size={15} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteItem(item.id)}
                                    className="rounded p-1.5 text-[#78716c] hover:bg-red-50 hover:text-red-600"
                                    title="Delete"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {menuItems.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-12 text-center text-[#78716c]">
                            No menu items yet. Click &quot;Add Menu Item&quot; to create your first dish!
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ── DISPLAY TABLES TAB ────────────────────────────────────────── */}
            {activeTab === "tables" && (
              <div className="space-y-6">
                {/* Intro guide banner */}
                <div className="rounded-xl border border-[#e5e1dc] bg-[#faf8f5] p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Sparkles size={18} className="text-[#e58b45]" />
                        <h2 className="text-[17px] sm:text-[19px] font-bold text-[#292524] [font-family:Georgia,serif]">
                          Home Page Dish Priority
                        </h2>
                      </div>
                      <p className="mt-1 text-[12px] sm:text-[13px] text-[#78716c] leading-relaxed max-w-[760px]">
                        Choose which dishes appear first on your menu.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-[#78716c]">
                      <span className="rounded-full bg-white px-3 py-1.5 border border-[#e5e1dc] font-semibold text-[#292524] shadow-xs">
                        {table1Items.length + table2Items.length + table3Items.length} / 18 Placed
                      </span>
                      <span className="rounded-full bg-white px-3 py-1.5 border border-[#e5e1dc] shadow-xs">
                        {unassignedItems.length} Unassigned
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3 Display Tables */}
                {[
                  {
                    num: 1 as const,
                    title: "Priority 1",
                    badge: "Shows First",
                    badgeColor: "bg-emerald-50 text-emerald-800 border-emerald-200",
                    items: table1Items
                  },
                  {
                    num: 2 as const,
                    title: "Priority 2",
                    badge: "Shows Second",
                    badgeColor: "bg-blue-50 text-blue-800 border-blue-200",
                    items: table2Items
                  },
                  {
                    num: 3 as const,
                    title: "Priority 3",
                    badge: "Shows Third",
                    badgeColor: "bg-purple-50 text-purple-800 border-purple-200",
                    items: table3Items
                  },
                ].map((tbl) => {
                  const isFull = tbl.items.length >= 6;
                  return (
                    <div
                      key={tbl.num}
                      className={`rounded-[14px] border shadow-xs overflow-hidden ${tbl.num === 1
                        ? "border-emerald-200 bg-emerald-50/25"
                        : tbl.num === 2
                          ? "border-blue-200 bg-blue-50/25"
                          : "border-purple-200 bg-purple-50/25"
                        }`}
                    >
                      {/* Table Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-[#e5e1dc] bg-[#faf8f5] px-4 py-3.5 sm:px-5 gap-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="text-[16px] sm:text-[17px] font-bold text-[#292524] [font-family:Georgia,serif]">
                            {tbl.title}
                          </h3>
                          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${tbl.badgeColor}`}>
                            {tbl.badge}
                          </span>
                          <span className="text-[12px] text-[#78716c]">
                            ({tbl.items.length} / 6 products)
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isFull || assigningTable || unassignedItems.length === 0}
                            onClick={() => {
                              setActionError(null);
                              setTableSearchQuery("");
                              setTargetTableForAdd(tbl.num);
                              setAddTableModalOpen(true);
                            }}
                            className="flex items-center gap-1.5 rounded-full bg-[#292524] px-3.5 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#44403c] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Plus size={14} />
                            {isFull ? "Table Full (6/6)" : `Add to ${tbl.title}`}
                          </button>
                        </div>
                      </div>

                      {/* 6 Slots Grid */}
                      <div className="p-4 sm:p-5">
                        {assigningTable && (
                          <div className="mb-3 flex items-center justify-center gap-2 rounded-lg border border-[#f3d2b4] bg-[#fff7ed] px-3 py-2 text-[12px] font-semibold text-[#b45309]">
                            <RefreshCw className="animate-spin" size={14} /> Updating table priorities…
                          </div>
                        )}
                        <div className="flex gap-3 overflow-x-auto pb-3 snap-x snap-mandatory scrollbar-thin">
                          {/* Render filled slots */}
                          {tbl.items.map((item, idx) => (
                            <div
                              key={item.id}
                              className="relative flex w-[260px] min-w-[260px] shrink-0 snap-start flex-col justify-between rounded-xl border border-[#eae7e2] bg-white p-3.5 shadow-xs transition-shadow hover:shadow-sm"
                            >
                              <div className="flex items-start gap-3">
                                {/* Thumbnail */}
                                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#faf8f5] border border-[#eae7e2]">
                                  {item.imageUrl ? (
                                    <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
                                  ) : (
                                    <div className="grid h-full w-full place-items-center text-xl">🍔</div>
                                  )}
                                  <span className="absolute left-1 top-1 rounded bg-[#292524]/80 px-1 text-[9px] font-bold text-white">
                                    #{idx + 1}
                                  </span>
                                </div>

                                <div className="min-w-0 flex-1">
                                  <h4 className="truncate text-[13px] font-bold text-[#292524]">{item.name}</h4>
                                  <span className="inline-block mt-0.5 rounded bg-[#f5f2ed] px-2 py-0.5 text-[10px] font-medium text-[#78716c]">
                                    {item.category?.name ?? "Dish"}
                                  </span>
                                  <div className="mt-1 flex items-center justify-between">
                                    <span className="text-[12px] font-bold text-[#e58b45]">₹{item.price}</span>
                                    <span
                                      className={`text-[10px] font-semibold ${item.isAvailable ? "text-emerald-700" : "text-red-600"
                                        }`}
                                    >
                                      {item.isAvailable ? "● Available" : "○ Sold Out"}
                                    </span>
                                  </div>
                                </div>
                              </div>
                                
                              {/* Slot Controls */}
                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ece6] pt-2.5">
                                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                  {/* Move Up */}
                                  <button
                                    type="button"
                                    title="Move up in order"
                                    disabled={idx === 0 || assigningTable}
                                    onClick={() => moveItemInTable(tbl.num, idx, "up")}
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#e5e1dc] text-[#78716c] hover:bg-[#faf8f5] hover:text-[#292524] disabled:opacity-30"
                                  >
                                    <ArrowUp size={13} />
                                  </button>

                                  {/* Move Down */}
                                  <button
                                    type="button"
                                    title="Move down in order"
                                    disabled={idx === tbl.items.length - 1 || assigningTable}
                                    onClick={() => moveItemInTable(tbl.num, idx, "down")}
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#e5e1dc] text-[#78716c] hover:bg-[#faf8f5] hover:text-[#292524] disabled:opacity-30"
                                  >
                                    <ArrowDown size={13} />
                                  </button>

                                  {/* Switch Priority */}
                                  <select
                                    disabled={assigningTable}
                                    value={String(tbl.num)}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (val === "none") {
                                        handleRemoveFromTable(item.id);
                                      } else {
                                        const newTbl = parseInt(val, 10) as 1 | 2 | 3;
                                        handleAssignToTable(item.id, newTbl);
                                      }
                                    }}
                                    className="h-8 min-w-0 max-w-full rounded border border-[#e5e1dc] bg-white px-1.5 text-[10px] font-medium text-[#78716c] outline-none"
                                    title="Switch table"
                                  >
                                    <option value="1" disabled={tbl.num !== 1 && table1Items.length >= 6}>
                                      Priority 1 {tbl.num !== 1 && table1Items.length >= 6 ? "(Full)" : ""}
                                    </option>
                                    <option value="2" disabled={tbl.num !== 2 && table2Items.length >= 6}>
                                      Priority 2 {tbl.num !== 2 && table2Items.length >= 6 ? "(Full)" : ""}
                                    </option>
                                    <option value="3" disabled={tbl.num !== 3 && table3Items.length >= 6}>
                                      Priority 3 {tbl.num !== 3 && table3Items.length >= 6 ? "(Full)" : ""}
                                    </option>
                                    <option value="none">Remove from table</option>
                                  </select>
                                </div>

                                {/* Remove Button */}
                                <button
                                  type="button"
                                  title="Remove from table (moves to unassigned)"
                                  disabled={assigningTable}
                                  onClick={() => handleRemoveFromTable(item.id)}
                                  className="flex h-8 shrink-0 items-center justify-center gap-1 rounded-md px-2.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                                >
                                  <X size={13} />
                                  Remove
                                </button>
                              </div>
                            </div>
                          ))}

                          {/* Render empty slots up to 6 */}
                          {Array.from({ length: 6 - tbl.items.length }).map((_, emptyIdx) => {
                            const slotNumber = tbl.items.length + emptyIdx + 1;
                            return (
                              <button
                                key={`empty-${slotNumber}`}
                                type="button"
                                disabled={assigningTable || unassignedItems.length === 0}
                                onClick={() => {
                                  setActionError(null);
                                  setTableSearchQuery("");
                                  setTargetTableForAdd(tbl.num);
                                  setAddTableModalOpen(true);
                                }}
                                className="flex min-h-[140px] w-[260px] min-w-[260px] shrink-0 snap-start flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#e5e1dc] bg-[#faf8f5]/60 p-4 text-center transition-all hover:border-[#e58b45] hover:bg-[#fff7ed]/50 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <div className="mb-1.5 flex h-8 w-8 items-center justify-center rounded-full border border-[#eae7e2] bg-white text-[#78716c] shadow-2xs">
                                  <Plus size={14} />
                                </div>

                                <span className="text-[12px] font-bold text-[#292524]">
                                  Slot #{slotNumber} Available
                                </span>

                                <span className="mt-0.5 text-[10px] text-[#a8a29e]">
                                  {unassignedItems.length > 0
                                    ? "Click to assign dish"
                                    : "No unassigned dishes"}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Unassigned Dishes section */}
                <div className="rounded-[14px] border border-[#e5e1dc] bg-white p-4 sm:p-5 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#e5e1dc] pb-3 mb-4">
                    <div>
                      <h3 className="text-[16px] font-bold text-[#292524] [font-family:Georgia,serif]">
                        Unassigned Dishes ({unassignedItems.length})
                      </h3>
                      <p className="text-[12px] text-[#78716c]">
                        These dishes have no table assigned. On the Home page, they display in default order after all 3 tables above.
                      </p>
                    </div>
                  </div>

                  {unassignedItems.length === 0 ? (
                    <div className="py-8 text-center text-[13px] text-[#a8a29e]">
                      All dishes are currently assigned to Table 1, Table 2, or Table 3!
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {unassignedItems.map((dish) => (
                        <div
                          key={dish.id}
                          className="flex items-center justify-between rounded-xl border border-[#eae7e2] p-2.5 bg-[#faf8f5]/40"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-[#faf8f5] border border-[#eae7e2]">
                              {dish.imageUrl ? (
                                <img src={dish.imageUrl} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <div className="grid h-full w-full place-items-center text-sm">🍔</div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-[12px] font-bold text-[#292524]">{dish.name}</p>
                              <p className="text-[10px] text-[#78716c]">₹{dish.price} • {dish.category?.name}</p>
                            </div>
                          </div>

                          {/* Quick assign buttons */}
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={table1Items.length >= 6 || assigningTable}
                              onClick={() => handleAssignToTable(dish.id, 1)}
                              className="rounded bg-white border border-[#e5e1dc] px-2 py-1 text-[10px] font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-30"
                              title="Assign to Table 1"
                            >
                              + T1
                            </button>
                            <button
                              type="button"
                              disabled={table2Items.length >= 6 || assigningTable}
                              onClick={() => handleAssignToTable(dish.id, 2)}
                              className="rounded bg-white border border-[#e5e1dc] px-2 py-1 text-[10px] font-bold text-blue-800 hover:bg-blue-50 disabled:opacity-30"
                              title="Assign to Table 2"
                            >
                              + T2
                            </button>
                            <button
                              type="button"
                              disabled={table3Items.length >= 6 || assigningTable}
                              onClick={() => handleAssignToTable(dish.id, 3)}
                              className="rounded bg-white border border-[#e5e1dc] px-2 py-1 text-[10px] font-bold text-purple-800 hover:bg-purple-50 disabled:opacity-30"
                              title="Assign to Table 3"
                            >
                              + T3
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── CATEGORIES TAB ────────────────────────────────────────────── */}
            {activeTab === "categories" && (
              <div className="overflow-hidden rounded-[12px] border border-[#e5e1dc] bg-white shadow-sm">
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[450px] text-left text-[13px]">
                    <thead className="border-b border-[#e5e1dc] bg-[#faf8f5] text-[11px] font-bold uppercase tracking-wider text-[#78716c]">
                      <tr>
                        <th className="px-4 py-3.5">Category Name</th>
                        <th className="px-4 py-3.5">Items in Category</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5e1dc]">
                      {categories.map((cat) => {
                        const count = menuItems.filter((m) => m.categoryId === cat.id).length;
                        const isDeleting = deletingCategoryId === cat.id;
                        return (
                          <tr
                            key={cat.id}
                            className={`transition-all duration-300 ${isDeleting
                              ? "animate-delete-row border-l-4 border-l-red-500 shadow-[inset_0_1px_0_rgba(239,68,68,0.2),inset_0_-1px_0_rgba(239,68,68,0.2)] select-none"
                              : "hover:bg-[#faf8f5] transition-colors"
                              }`}
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`font-bold transition-all ${isDeleting
                                    ? "text-red-700/80 line-through decoration-red-400"
                                    : "text-[#292524]"
                                    }`}
                                >
                                  {cat.name}
                                </span>
                                {isDeleting && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 animate-pulse tracking-wide uppercase">
                                    Deleting...
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${isDeleting
                                  ? "bg-red-100/60 text-red-600 line-through"
                                  : "bg-[#faf8f5] text-[#78716c]"
                                  }`}
                              >
                                {count} {count === 1 ? "item" : "items"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              {isDeleting ? (
                                <div className="inline-flex items-center gap-2 rounded-full border border-red-200/90 bg-white/90 px-3 py-1.5 text-[11px] font-bold text-red-600 shadow-[0_2px_8px_rgba(239,68,68,0.18)] backdrop-blur-sm">
                                  <span className="relative flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-red-600"></span>
                                  </span>
                                  <Loader2 size={13} className="animate-spin text-red-600" />
                                  <span className="tracking-wide">Deleting...</span>
                                </div>
                              ) : (
                                <div className="flex justify-end gap-2">
                                  <button
                                    onClick={() => {
                                      setActionError(null);
                                      setEditingCat(cat);
                                      setCatModalOpen(true);
                                    }}
                                    className="rounded p-1.5 text-[#78716c] hover:bg-[#fff7ed] hover:text-[#e58b45]"
                                    title="Edit"
                                  >
                                    <Edit2 size={15} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteCategory(cat.id)}
                                    className="rounded p-1.5 text-[#78716c] hover:bg-red-50 hover:text-red-600"
                                    title="Delete"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {categories.length === 0 && (
                        <tr>
                          <td colSpan={3} className="py-12 text-center text-[#78716c]">
                            No categories yet. Click &quot;Add Category&quot; to get started.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ── MANAGERS TAB (Owner Only) ─────────────────────────────────── */}
            {isOwner && activeTab === "managers" && (
              <div className="overflow-hidden rounded-[12px] border border-[#e5e1dc] bg-white shadow-sm">
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[750px] text-left text-[13px]">
                    <thead className="border-b border-[#e5e1dc] bg-[#faf8f5] text-[11px] font-bold uppercase tracking-wider text-[#78716c]">
                      <tr>
                        <th className="px-4 py-3.5">Manager Name</th>
                        <th className="px-4 py-3.5">Email</th>
                        <th className="px-4 py-3.5">Phone</th>
                        <th className="px-4 py-3.5">Password</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#e5e1dc]">
                      {managers.map((man) => {
                        const isDeleting = deletingManagerId === man.id;
                        return (
                          <tr
                            key={man.id}
                            className={`transition-all duration-300 ${isDeleting
                              ? "animate-delete-row border-l-4 border-l-red-500 shadow-[inset_0_1px_0_rgba(239,68,68,0.2),inset_0_-1px_0_rgba(239,68,68,0.2)] select-none"
                              : "hover:bg-[#faf8f5] transition-colors"
                              }`}
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`font-bold transition-all ${isDeleting
                                    ? "text-red-700/80 line-through decoration-red-400"
                                    : "text-[#292524]"
                                    }`}
                                >
                                  {man.name || "—"}
                                </span>
                                {isDeleting && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 animate-pulse tracking-wide uppercase">
                                    Deleting...
                                  </span>
                                )}
                              </div>
                            </td>

                            <td
                              className={`px-4 py-3 transition-colors ${isDeleting ? "text-red-400/80 line-through" : "text-[#78716c]"
                                }`}
                            >
                              {man.email}
                            </td>

                            <td
                              className={`px-4 py-3 transition-colors ${isDeleting ? "text-red-400/80 line-through" : "text-[#78716c]"
                                }`}
                            >
                              {man.phone}
                            </td>

                            <td
                              className={`px-4 py-3 font-mono text-[12px] transition-colors ${isDeleting ? "text-red-400/80 line-through" : "text-[#292524]"
                                }`}
                            >
                              {man.password || "—"}
                            </td>

                            <td className="px-4 py-3 text-right">
                              {isDeleting ? (
                                <div className="inline-flex items-center gap-2 rounded-full border border-red-200/90 bg-white/90 px-3 py-1.5 text-[11px] font-bold text-red-600 shadow-[0_2px_8px_rgba(239,68,68,0.18)] backdrop-blur-sm">
                                  <span className="relative flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-red-600"></span>
                                  </span>
                                  <Loader2 size={13} className="animate-spin text-red-600" />
                                  <span className="tracking-wide">Deleting...</span>
                                </div>
                              ) : (
                                <div className="flex justify-end gap-2">
                                  <button
                                    onClick={() => {
                                      setActionError(null);
                                      setEditingManager(man);
                                      setManagerModalOpen(true);
                                    }}
                                    className="rounded p-1.5 text-[#78716c] hover:bg-[#fff7ed] hover:text-[#e58b45]"
                                    title="Edit"
                                  >
                                    <Edit2 size={15} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteManager(man.id)}
                                    className="rounded p-1.5 text-[#78716c] hover:bg-red-50 hover:text-red-600"
                                    title="Delete"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}

                      {managers.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-12 text-center text-[#78716c]">
                            No managers added yet. Click &quot;Add Manager&quot; to create a manager account.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── MODAL: ADD / EDIT MENU ITEM ──────────────────────────────────────── */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[rgba(32,27,21,0.67)] p-4 overflow-y-auto">
          <div className="relative w-full max-w-[500px] rounded-[14px] bg-white p-6 shadow-xl my-8">
            <button
              type="button"
              onClick={closeItemModal}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#faf8f5] text-[#78716c] transition-all hover:bg-red-50 hover:text-red-600"
              aria-label="Close modal"
            >
              <X size={20} strokeWidth={2.2} />
            </button>

            <h2 className="mb-4 text-xl font-bold [font-family:Georgia,serif]">
              {editingItem ? "Edit Menu Item" : "Add Menu Item"}
            </h2>

            {actionError && (
              <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-700">
                <span>⚠️ {actionError}</span>
                <button
                  type="button"
                  onClick={() => setActionError(null)}
                  className="font-bold text-red-800 hover:text-red-950 px-1"
                >
                  ×
                </button>
              </div>
            )}
            <form onSubmit={handleSaveItem} className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-[#292524]">Item Name</label>
                <input
                  name="name"
                  required
                  defaultValue={editingItem?.name ?? ""}
                  placeholder={isOwner ? "e.g. Malabar Chicken Pizza" : "e.g. Smoky Chicken Burger"}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#292524]">Category</label>
                  <select name="categoryId" required defaultValue={editingItem?.categoryId ?? categories[0]?.id} className={inputClass}>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#292524]">Price (₹)</label>
                  <input
                    name="price"
                    type="number"
                    step="1"
                    required
                    defaultValue={editingItem?.price ?? ""}
                    placeholder={isOwner ? "250" : "220"}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#292524]">Description</label>
                <textarea
                  name="description"
                  rows={3}
                  required
                  defaultValue={editingItem?.description ?? ""}
                  placeholder="Describe ingredients, taste, etc."
                  className={inputClass}
                />
              </div>

              {/* ── Dish Image (Required: Take photo on phone or Upload) ── */}
              <div>
                <label className="text-[11px] font-bold text-[#292524]">
                  Dish Image <span className="text-red-500">*</span>
                </label>

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleImageFileChange}
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageFileChange}
                />

                <input type="hidden" name="imageUrl" value={uploadedImageUrl} />
                <input type="hidden" name="imageKey" value={uploadedImageKey} />

                <div className="mt-1.5 space-y-2">
                  {uploadedImageUrl ? (
                    <div className="relative h-40 w-full overflow-hidden rounded-[8px] border border-[#e5e1dc] bg-[#faf8f5]">
                      <img
                        src={uploadedImageUrl}
                        alt="Dish preview"
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedImageUrl("");
                          setUploadedImageKey("");
                          setPendingImageFile(null);
                        }}
                        className="absolute right-2 top-2 rounded-full bg-[rgba(0,0,0,0.6)] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-black"
                      >
                        Change
                      </button>
                    </div>
                  ) : null}

                  {uploadingImage && (
                    <div className="flex items-center justify-center gap-2 rounded-[8px] border border-[#e5e1dc] bg-[#faf8f5] py-4 text-[12px] font-semibold text-[#e58b45]">
                      <RefreshCw className="animate-spin" size={16} /> Uploading image...
                    </div>
                  )}

                  {uploadError && (
                    <p className="text-[11px] text-red-600">⚠️ {uploadError}</p>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex items-center justify-center gap-1.5 rounded-[7px] border border-[#e5e1dc] bg-white py-2.5 text-[12px] font-bold text-[#292524] transition-colors hover:border-[#e58b45] hover:bg-[#fff7ed] disabled:opacity-50"
                    >
                      <Camera size={15} className="text-[#e58b45]" /> Take photo (phone)
                    </button>

                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center justify-center gap-1.5 rounded-[7px] border border-[#e5e1dc] bg-white py-2.5 text-[12px] font-bold text-[#292524] transition-colors hover:border-[#e58b45] hover:bg-[#fff7ed] disabled:opacity-50"
                    >
                      <Upload size={15} className="text-[#e58b45]" /> Upload image
                    </button>
                  </div>
                  {!uploadedImageUrl && (
                    <p className="text-[11px] text-[#78716c]">
                      Please take a photo with your phone or upload an image file (JPG, PNG, WebP).
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#292524]">Availability</label>
                <select name="isAvailable" defaultValue={editingItem ? String(editingItem.isAvailable) : "true"} className={inputClass}>
                  <option value="true">Available</option>
                  <option value="false">Unavailable / Sold Out</option>
                </select>
              </div>
              <div className="mt-4 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeItemModal}
                  disabled={savingItem}
                  className="rounded-lg border border-[#e5e1dc] px-4 py-2 text-[12px] font-semibold text-[#78716c]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingImage || savingItem}
                  className="flex min-w-[118px] items-center justify-center gap-2 rounded-lg bg-[#e58b45] px-5 py-2 text-[12px] font-bold text-white hover:bg-[#d4793a] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingItem && <RefreshCw className="animate-spin" size={14} />}
                  {savingItem ? (editingItem ? "Updating..." : "Creating...") : (editingItem ? "Update Item" : "Create Item")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: ADD / EDIT CATEGORY ───────────────────────────────────────── */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[rgba(32,27,21,0.67)] p-4">
          <div className="relative w-full max-w-[420px] rounded-[14px] bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setCatModalOpen(false);
                setEditingCat(null);
              }}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#faf8f5] text-[#78716c] transition-all hover:bg-red-50 hover:text-red-600"
              aria-label="Close modal"
            >
              <X size={20} strokeWidth={2.2} />
            </button>
            <h2 className="mb-4 text-xl font-bold [font-family:Georgia,serif]">
              {editingCat ? "Edit Category" : "Add Category"}
            </h2>

            {actionError && (
              <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-700">
                <span>⚠️ {actionError}</span>
                <button
                  type="button"
                  onClick={() => setActionError(null)}
                  className="font-bold text-red-800 hover:text-red-950 px-1"
                >
                  ×
                </button>
              </div>
            )}
            <form onSubmit={handleSaveCategory} className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-[#292524]">Category Name</label>
                <input
                  name="name"
                  required
                  defaultValue={editingCat?.name ?? ""}
                  placeholder={isOwner ? "e.g. Beverages" : "e.g. Desserts"}
                  className={inputClass}
                />
              </div>
              <div className="mt-4 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingCategory}
                  onClick={() => {
                    setActionError(null);
                    setCatModalOpen(false);
                    setEditingCat(null);
                  }}
                  className="rounded-lg border border-[#e5e1dc] px-4 py-2 text-[12px] font-semibold text-[#78716c] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCategory}
                  className="flex min-w-[145px] items-center justify-center gap-2 rounded-lg bg-[#e58b45] px-5 py-2 text-[12px] font-bold text-white hover:bg-[#d4793a] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingCategory && <RefreshCw className="animate-spin" size={14} />}
                  {savingCategory ? (editingCat ? "Updating..." : "Creating...") : (editingCat ? "Update Category" : "Create Category")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: ADD / EDIT MANAGER (Owner Only) ───────────────────────────── */}
      {isOwner && managerModalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[rgba(32,27,21,0.67)] p-4">
          <div className="relative w-full max-w-[420px] rounded-[14px] bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setManagerModalOpen(false);
                setEditingManager(null);
              }}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#faf8f5] text-[#78716c] transition-all hover:bg-red-50 hover:text-red-600"
              aria-label="Close modal"
            >
              <X size={20} strokeWidth={2.2} />
            </button>
            <h2 className="mb-4 text-xl font-bold [font-family:Georgia,serif]">
              {editingManager ? "Edit Manager" : "Add New Manager"}
            </h2>

            {actionError && (
              <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-700">
                <span>⚠️ {actionError}</span>
                <button
                  type="button"
                  onClick={() => setActionError(null)}
                  className="font-bold text-red-800 hover:text-red-950 px-1"
                >
                  ×
                </button>
              </div>
            )}
            <form onSubmit={handleSaveManager} className="space-y-3">
              {editingManager && (
                <div>
                  <label className="text-[11px] font-bold text-[#292524]">Full Name</label>
                  <input
                    name="name"
                    defaultValue={editingManager.name ?? ""}
                    placeholder="e.g. John Doe"
                    className={inputClass}
                  />
                </div>
              )}
              <div>
                <label className="text-[11px] font-bold text-[#292524]">Email Address</label>
                <input
                  name="email"
                  type="email"
                  required
                  defaultValue={editingManager?.email ?? ""}
                  placeholder="manager@example.com"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#292524]">Phone Number (10 digits)</label>
                <input
                  name="phone"
                  required
                  defaultValue={editingManager?.phone ?? ""}
                  placeholder="9876543210"
                  className={inputClass}
                />
              </div>
              {editingManager && (
                <div>
                  <label className="text-[11px] font-bold text-[#292524]">Password</label>
                  <input
                    name="password"
                    defaultValue={editingManager.password ?? ""}
                    placeholder="••••••••"
                    className={inputClass}
                  />
                </div>
              )}
              <div className="mt-4 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingManager}
                  onClick={() => {
                    setActionError(null);
                    setManagerModalOpen(false);
                    setEditingManager(null);
                  }}
                  className="rounded-lg border border-[#e5e1dc] px-4 py-2 text-[12px] font-semibold text-[#78716c] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingManager}
                  className="flex min-w-[145px] items-center justify-center gap-2 rounded-lg bg-[#e58b45] px-5 py-2 text-[12px] font-bold text-white hover:bg-[#d4793a] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingManager && <RefreshCw className="animate-spin" size={14} />}
                  {savingManager ? (editingManager ? "Updating..." : "Creating...") : (editingManager ? "Update Manager" : "Create Manager")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ── MODAL: CONFIRM LOGOUT ────────────────────────────────────────────── */}
      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[rgba(32,27,21,0.67)] p-4"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !loggingOut) setLogoutConfirmOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-[380px] rounded-[14px] bg-white p-6 shadow-xl max-[620px]:p-5"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dashboard-logout-title"
          >
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => setLogoutConfirmOpen(false)}
              className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full text-[#78716c] transition-colors hover:bg-[#faf8f5] hover:text-[#292524] disabled:opacity-50"
              aria-label="Close modal"
            >
              <X size={18} strokeWidth={2.2} />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 border border-red-100">
                <LogOut size={22} strokeWidth={2} />
              </div>

              <h3
                id="dashboard-logout-title"
                className="text-[19px] font-bold text-[#292524] [font-family:Georgia,serif]"
              >
                Confirm Logout
              </h3>

              <p className="mt-2 text-[13px] leading-relaxed text-[#78716c]">
                Are you sure you want to log out from the dashboard? You will need to sign in again to access admin features.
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
