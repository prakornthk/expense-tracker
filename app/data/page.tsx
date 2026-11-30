"use client";

import { ChevronLeft, ChevronRight, FileDown, FileUp, HardDriveDownload } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { applyBackup, downloadBackupFile, exportBackup, type BackupFile } from "@/lib/backup";
import { NiskImportError, convertNiskBackup } from "@/lib/import-nisk";
import { countRows, ensureSeeded, type RowCounts } from "@/lib/local-store";

function ActionRow({
  title,
  description,
  icon,
  onClick,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-4 rounded-3xl border hairline bg-card p-4 text-left shadow-sm transition-transform active:scale-[0.99]"
    >
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-lg font-bold">{title}</span>
        <span className="text-sm leading-snug text-muted-foreground">{description}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
    </button>
  );
}

function readJsonFile(file: File): Promise<unknown> {
  return file.text().then((text) => JSON.parse(text));
}

/** จอข้อมูล — ข้อมูลในเครื่อง + สำรอง/ย้ายเครื่อง + นำเข้าประวัติจาก server เก่า (มติ 5, 7) */
export default function DataPage() {
  const [counts, setCounts] = useState<RowCounts | null>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const dbInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    await ensureSeeded();
    setCounts(await countRows());
  }, []);

  useEffect(() => {
    void (async () => {
      await refresh();
    })();
  }, [refresh]);

  function exportJson() {
    void (async () => {
      const file = await exportBackup();
      downloadBackupFile(file);
      toast.success("ส่งออกไฟล์สำรองแล้ว");
    })();
  }

  function importJson(file: File) {
    void (async () => {
      try {
        const parsed = await readJsonFile(file);
        const result = await applyBackup(parsed as BackupFile);
        toast.success(
          `นำเข้าสำเร็จ — รายการ ${result.transactionsAdded} • หมวดใหม่ ${result.categoriesAdded} • คำเรียนรู้ ${result.keywordsAdded}`
        );
        await refresh();
      } catch {
        toast.error("ไฟล์สำรองไม่ถูกต้อง");
      }
    })();
  }

  function importNiskDb(file: File) {
    void (async () => {
      try {
        const data = new Uint8Array(await file.arrayBuffer());
        const { file: backupFile } = await convertNiskBackup(data);
        await applyBackup(backupFile);
        toast.success(
          `นำเข้าจาก server เก่าสำเร็จ — รายการ ${backupFile.transactions.length} • หมวด ${backupFile.categories.length} • คำเรียนรู้ ${backupFile.keyword_categories.length}`
        );
        await refresh();
      } catch (error) {
        if (error instanceof NiskImportError) toast.error(error.message);
        else toast.error("อ่านไฟล์ backup ไม่สำเร็จ");
      }
    })();
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-10 pt-6">
      <header className="relative flex items-center justify-center">
        <Link
          href="/"
          aria-label="ย้อนกลับ"
          className="absolute left-0 -my-3 flex items-center gap-1 py-3 text-foreground transition-transform active:scale-95"
        >
          <ChevronLeft className="size-5" strokeWidth={1.75} />
          <span className="text-base font-semibold">ย้อนกลับ</span>
        </Link>
        <h1 className="text-xl font-bold">ข้อมูล</h1>
      </header>

      <section className="rounded-3xl border hairline bg-card p-5 shadow-sm">
        <h2 className="text-lg font-bold">ข้อมูลในเครื่อง</h2>
        <div className="mt-4 grid grid-cols-3 text-center">
          <div className="flex flex-col gap-1">
            <span className="tnum text-3xl font-bold">{counts?.transactions ?? "–"}</span>
            <span className="text-sm text-muted-foreground">รายการ</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="tnum text-3xl font-bold">{counts?.categories ?? "–"}</span>
            <span className="text-sm text-muted-foreground">หมวด</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="tnum text-3xl font-bold">{counts?.keywordCategories ?? "–"}</span>
            <span className="text-sm text-muted-foreground">คำเรียนรู้</span>
          </div>
        </div>
        <p className="mt-4 text-sm leading-snug text-muted-foreground">
          ข้อมูลทั้งหมดเก็บในเครื่องของคุณ ไม่มีการส่งออกไป server
        </p>
      </section>

      <h2 className="mt-2 px-1 text-base font-bold">สำรอง / ย้ายเครื่อง</h2>
      <ActionRow
        title="ส่งออกไฟล์สำรอง (JSON)"
        description="ไฟล์เดียวครบทุกตาราง — เช่นเมื่อจะย้ายไปเปิดเครื่องใหม่"
        icon={<FileDown className="size-5" strokeWidth={1.75} />}
        onClick={exportJson}
      />
      <ActionRow
        title="นำเข้าไฟล์สำรอง"
        description="เลือกไฟล์ JSON ที่ส่งออกไว้ — รายการที่ซ้ำจะไม่ถูกนำเข้าซ้ำ"
        icon={<FileUp className="size-5" strokeWidth={1.75} />}
        onClick={() => jsonInputRef.current?.click()}
      />

      <h2 className="mt-2 px-1 text-base font-bold">นำเข้าประวัติเดิม</h2>
      <ActionRow
        title="นำเข้าข้อมูลจาก server เก่า (.db)"
        description="เลือกไฟล์ DB backup จาก money.quantumatr.com เดิม — รายการ/หมวด/คำเรียนรู้นับถ้วน ใช้ครั้งเดียว"
        icon={<HardDriveDownload className="size-5" strokeWidth={1.75} />}
        onClick={() => dbInputRef.current?.click()}
      />

      <input
        ref={jsonInputRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) importJson(file);
          e.target.value = "";
        }}
      />
      <input
        ref={dbInputRef}
        type="file"
        accept=".db,application/vnd.sqlite3,application/x-sqlite3"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) importNiskDb(file);
          e.target.value = "";
        }}
      />
    </main>
  );
}
