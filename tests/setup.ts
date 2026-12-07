import { beforeEach } from "vitest";
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { closeDb } from "@/lib/idb";

beforeEach(() => {
  // ปิด connection เก่า (getDb คง promise เก่าไว้ข้าม test ได้) แล้วแทน factory global ด้วย DB ใหม่สด
  closeDb();
  globalThis.indexedDB = new IDBFactory();
});
