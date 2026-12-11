# ADR-0004: เปิด repo เป็น Open Source (MIT) — cutover สาย PWA สู่ public

- สถานะ: **ยอมรับแล้ว** (มติเจ้าของล็อก 2026-12-11 — ทำตามลำดับงาน ATLA-981 โดยไม่ถามใหม่)
- วันที่: 2026-12-11 (มติ) · บันทึก: 2026-12-12
- ใบงานที่เกี่ยวข้อง: ATLA-981 (scope + AC + audit report)
- ปรับปรุง: สถานะ "repo ส่วนตัว" ที่เคยเป็นฐานของ ADR-0002/0003 ยกเลิก — repo เป็น public ตั้งแต่ cutover

## บริบท

Repo `expense-tracker` เดิมเป็นส่วนตัวและผ่านการใช้งานสองสายประวัติ (server ยุคแรก
และสาย PWA local-first ปัจจุบัน) ประวัติเก่ามีเนื้อหาหมวดที่ไม่ควรเปิดเผยต่อสาธารณะ
ปะปนใน commits ร่วมของสองสาย จึงเปิดประวัติเดิมทั้งก้อนบน public ไม่ได้
(ผล audit ลึกทั้งสองสายรายงานบนใบงาน ATLA-981 ก่อนแตะ main ตามลำดับงาน)

## มติของเจ้าของ (ล็อก 2026-12-11 — สรุปหัวข้อ)

- เปิด public + สัญญาอนุญาต MIT · ชื่อ repo คง `expense-tracker` · default branch คง `main`
- ประวัติ: audit ลึกก่อนแตะ main เสมอ · เมื่อพบเนื้อหาต้องซ่อนในประวัติ shared
  → reset เป็น orphan seed commit จาก tree หัวสาย PWA (fallback ล็อกล่วงหน้า)
  และ **ห้ามสร้าง archive branch** เด็ดขาด (branch คู่ขนาน = ช่องทางรั่ว)
- ของเดิมทั้งหมดสำรองเป็น git bundle เก็บส่วนตัวก่อนลบ refs
- tree ห้ามเหลือ artifact ยุค server (Dockerfile, docker-compose, proxy.ts, deploy/ ฯลฯ)
- ข้อมูลการเงินจริงของเจ้าของห้ามอยู่ใน repo เด็ดขาด — ค่า default ใด ๆ ในโค้ดต้องเป็น
  ค่า generic (ตัวนับวันจึงกำหนด default ใหม่เป็นค่า generic ตาม ADR นี้ด้วย)
- ภาพประกอบ README ต้องจับจาก clean instance + ข้อมูล demo ติดป้าย `Demo` เท่านั้น
- ไม่มี CONTRIBUTING / Code of Conduct / issue templates ในรอบนี้

## ผลที่ตามมา (การ implement)

- `main` = orphan seed commit (tree เท่าหัวสาย PWA) — งานถัดไปทำผ่าน PR บน branch
- README ใหม่ (EN หลัก + สรุปไทย), LICENSE (MIT), CONTEXT.md เปลี่ยนชื่อเป็น GLOSSARY.md
- residual ที่รับทราบ: `refs/pull/*` ฝั่ง GitHub ยัง fetch ได้เมื่อ repo เป็น public
  (GitHub-managed) — ทางเคลียร์สมบูรณ์คือเปิด repo ใหม่ เป็น decision แยกของเจ้าของ

## ความเสี่ยงที่ยอมรับ

- ประวัติ contribution เดิม (สาย server + สาย PWA ก่อน cutover) ไม่ปรากฏบน GitHub —
  เหลือเฉพาะ git bundle ส่วนตัวของเจ้าของ
- เครื่อง production ที่ตัวนับยังไม่มีค่าบันทึกใน settings store จะ render จาก default
  ในโค้ด — เมื่อ deploy รอบถัดไปตัวนับจะเปลี่ยนเป็นค่า generic ผู้ใช้ควรบันทึกค่าจริง
  ผ่านจอข้อมูลก่อน deploy
