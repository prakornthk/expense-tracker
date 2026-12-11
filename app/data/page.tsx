"use client";

import { ChevronRight, FileDown, FileUp, HardDriveDownload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { applyBackup, downloadBackupFile, exportBackup, type BackupFile } from "@/lib/backup";
import { loadCounterConfig, saveCounterConfig } from "@/lib/counter";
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
  const [counterStart, setCounterStart] = useState("");
  const [counterTarget, setCounterTarget] = useState("");
  const [counterDaily, setCounterDaily] = useState("");
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const dbInputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    await ensureSeeded();
    setCounts(await countRows());
  }, []);

  useEffect(() => {
    void (async () => {
      await refresh();
      const config = await loadCounterConfig();
      setCounterStart(config.startDate);
      setCounterTarget(String(config.targetDays));
      setCounterDaily(String(config.dailyAmount));
    })();
  }, [refresh]);

  function saveCounter() {
    void (async () => {
      const startDate = counterStart.trim();
      const targetDays = Number(counterTarget);
      const dailyAmount = Number(counterDaily);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        toast.error("วันเริ่มไม่ถูกต้อง");
        return;
      }
      if (!Number.isInteger(targetDays) || targetDays <= 0) {
        toast.error("เป้าหมายต้องเป็นจำนวนวันมากกว่า 0");
        return;
      }
      if (!Number.isFinite(dailyAmount) || dailyAmount <= 0) {
        toast.error("เงิน/วันต้องเป็นจำนวนมากกว่า 0");
        return;
      }
      await saveCounterConfig({ startDate, targetDays, dailyAmount });
      toast.success("บันทึกตัวนับวันแล้ว");
    })();
  }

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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 pb-28 pt-6">
      <header className="flex items-center justify-center">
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

      <section className="rounded-3xl border hairline bg-card p-5 shadow-sm">
        <h2 className="text-lg font-bold">ตัวนับวันส่วนตัว</h2>
        <p className="mt-1 text-sm leading-snug text-muted-foreground">
          วันเริ่ม เป้าหมาย และเงิน/วัน ของตัวนับบนจอทบทวน — แก้ได้ทุกเมื่อ ไม่ต้องแก้โค้ด
        </p>
        <div className="mt-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-muted-foreground">วันเริ่มนับ</span>
            <input
              type="date"
              value={counterStart}
              onChange={(e) => setCounterStart(e.target.value)}
              className="tnum w-full rounded-2xl border hairline bg-muted px-4 py-3 text-base text-foreground outline-none transition-shadow focus-visible:ring-4 focus-visible:ring-ring"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-muted-foreground">เป้าหมาย (จำนวนวัน)</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              value={counterTarget}
              onChange={(e) => setCounterTarget(e.target.value)}
              className="tnum w-full rounded-2xl border hairline bg-muted px-4 py-3 text-base text-foreground outline-none transition-shadow focus-visible:ring-4 focus-visible:ring-ring"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-muted-foreground">เงิน/วัน (บาท)</span>
            <input
              type="number"
              inputMode="decimal"
              min={1}
              step="any"
              value={counterDaily}
              onChange={(e) => setCounterDaily(e.target.value)}
              className="tnum w-full rounded-2xl border hairline bg-muted px-4 py-3 text-base text-foreground outline-none transition-shadow focus-visible:ring-4 focus-visible:ring-ring"
            />
          </label>
          <button
            type="button"
            onClick={saveCounter}
            className="rounded-full bg-primary py-3.5 text-center text-base font-bold text-primary-foreground shadow-sm transition-transform active:scale-[0.98]"
          >
            บันทึกตัวนับวัน
          </button>
        </div>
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
