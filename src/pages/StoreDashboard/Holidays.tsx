// src/pages/StoreDashboard/Holidays.tsx
import { useState, useMemo } from "react";
import { Search, Loader2, Pencil, Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAdminStore } from "@/context/store/useAdminStore";
import { useGetHolidays, useDeleteHoliday } from "@/hooks/usestoreTiming";
import HolidayForm from "@/components/Forms/HolidayForm";
import { toast } from "sonner";
import type { Holiday } from "@/api/storeTiming";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatDate = (dateStr: string) => {
  if (!dateStr) return "-";
  try {
    return new Date(dateStr).toLocaleDateString("en-GB");
  } catch {
    return "-";
  }
};

const formatHolidayTime = (dateStr: string) => {
  if (!dateStr) return "-";
  return dateStr.includes("T") ? dateStr.split("T")[1]?.substring(0, 5) : "-";
};

// ─── Component ────────────────────────────────────────────────────────────────

function HolidaysPage() {
  const { store_id } = useAdminStore();

  const [search, setSearch] = useState("");

  // ── Holiday state ──
  const [holidayFormOpen, setHolidayFormOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);
  const [deleteHolidayTarget, setDeleteHolidayTarget] =
    useState<Holiday | null>(null);

  // ── Data ──
  const { data: holidaysRaw, isLoading } = useGetHolidays(store_id);
  const { mutate: deleteHolidayItem, isPending: isDeletingHoliday } =
    useDeleteHoliday();

  const holidays = Array.isArray(holidaysRaw) ? holidaysRaw : [];

  // ── Search filter ──
  const filteredHolidays = useMemo(() => {
    const q = search.toLowerCase();
    if (!q) return holidays;
    return holidays.filter((h) => h.name.toLowerCase().includes(q));
  }, [holidays, search]);

  // ── Handlers ──
  const openAddHoliday = () => {
    setEditingHoliday(null);
    setHolidayFormOpen(true);
  };
  const openEditHoliday = (item: Holiday) => {
    setEditingHoliday(item);
    setHolidayFormOpen(true);
  };

  const handleDeleteHoliday = () => {
    if (!deleteHolidayTarget) return;
    deleteHolidayItem(deleteHolidayTarget.id, {
      onSuccess: () => {
        toast.success("Holiday deleted successfully");
        setDeleteHolidayTarget(null);
      },
      onError: (err: any) => {
        toast.error(err?.response?.data?.message || "Failed to delete");
        setDeleteHolidayTarget(null);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-border shadow-sm flex flex-col h-[calc(100vh-80px-var(--switcher-h,0px))]">
        {/* ── Card Header ── */}
        <div className="flex-shrink-0 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-5 py-4 border-b border-border">
          <h2 className="text-base font-semibold text-neutral-800">
            Holidays
          </h2>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-none">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
              />
              <Input
                placeholder="Search holidays..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 w-full sm:w-56"
              />
            </div>
            <Button
              onClick={openAddHoliday}
              className="flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">Add New</span>
              <span className="sm:hidden">Add</span>
            </Button>
          </div>
        </div>

        {/* ── Holidays Table ── */}
        <div className="hidden sm:flex flex-col flex-1 min-h-0">
          <div className="overflow-auto flex-1">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-white shadow-sm">
                <TableRow className="bg-muted/50">
                  <TableHead className="w-10 font-semibold text-neutral-700">
                    #
                  </TableHead>
                  <TableHead className="font-semibold text-neutral-700">
                    HOLIDAY TITLE
                  </TableHead>
                  <TableHead className="font-semibold text-neutral-700">
                    DATE
                  </TableHead>
                  <TableHead className="font-semibold text-neutral-700">
                    TIME
                  </TableHead>
                  <TableHead className="text-right font-semibold text-neutral-700">
                    ACTION
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-10">
                      <Loader2
                        className="animate-spin mx-auto text-primary"
                        size={24}
                      />
                    </TableCell>
                  </TableRow>
                ) : filteredHolidays.length > 0 ? (
                  filteredHolidays.map((item, index) => (
                    <TableRow key={item.id} className="hover:bg-muted/30">
                      <TableCell className="text-neutral-500">
                        {index + 1}
                      </TableCell>
                      <TableCell className="font-medium text-neutral-800">
                        {item.name}
                      </TableCell>
                      <TableCell className="text-neutral-700">
                        {formatDate(item.date)}
                      </TableCell>
                      <TableCell className="text-neutral-700">
                        {formatHolidayTime(item.date)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditHoliday(item)}
                            className="flex items-center gap-1 h-8 cursor-pointer"
                          >
                            <Pencil size={13} /> Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setDeleteHolidayTarget(item)}
                            className="flex items-center gap-1 h-8 cursor-pointer"
                          >
                            <Trash2 size={13} /> Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center py-10 text-neutral-400"
                    >
                      No holidays found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* ── Mobile Cards — Holidays ── */}
        <div className="sm:hidden flex-1 overflow-y-auto divide-y divide-border">
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="animate-spin text-primary" size={24} />
            </div>
          ) : filteredHolidays.length > 0 ? (
            filteredHolidays.map((item) => (
              <div key={item.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-neutral-800">
                      {item.name}
                    </p>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {formatDate(item.date)} at{" "}
                      {formatHolidayTime(item.date)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditHoliday(item)}
                      className="h-8 w-8 p-0 cursor-pointer"
                    >
                      <Pencil size={13} />
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setDeleteHolidayTarget(item)}
                      className="h-8 w-8 p-0 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-10 text-neutral-400 text-sm">
              No holidays found.
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="flex-shrink-0 px-4 py-2 border-t bg-muted/30">
          <p className="text-xs text-neutral-500">
            Total: <strong>{filteredHolidays.length}</strong>
          </p>
        </div>
      </div>

      {/* ── Forms ── */}
      <HolidayForm
        open={holidayFormOpen}
        onClose={() => {
          setHolidayFormOpen(false);
          setEditingHoliday(null);
        }}
        editData={editingHoliday}
      />

      {/* ── Delete Holiday Dialog ── */}
      <AlertDialog
        open={!!deleteHolidayTarget}
        onOpenChange={() => setDeleteHolidayTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Holiday?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-neutral-800">
                {deleteHolidayTarget?.name}
              </span>{" "}
              holiday permanently delete ho jaegi. Yeh action undo nahi ho
              sakta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteHoliday}
              disabled={isDeletingHoliday}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isDeletingHoliday && (
                <Loader2 className="animate-spin mr-1" size={14} />
              )}{" "}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default HolidaysPage;
