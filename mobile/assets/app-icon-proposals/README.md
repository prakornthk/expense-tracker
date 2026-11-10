# App icon proposals — Aurora (ATLA-621)

3 แบบไอคอนแอป Expense Tracker native ในภาษาดีไซน์ Aurora (ไล่สีเขียว-ฟ้า-ม่วง โทนมืดเป็นพระเอก)
เสนอให้เจ้าของเลือก 1 แบบ แล้วนำไป generate ชุด AppIconSet ทุกขนาดในขั้น implement โปลิช

| แบบ | ไฟล์ | ลักษณะ |
| --- | --- | --- |
| A | `icon-a.svg` / `icon-a-1024.png` | ไล่สี Aurora เต็มพื้น + กระเป๋าเงินสีขาว (บัตรเสียบ + แถบสแนปสีม่วง) |
| B | `icon-b.svg` / `icon-b-1024.png` | พื้นเข้มสนิท + แสงเรือง Aurora เป็นเส้นโค้ง + กระเป๋าเงินเส้นขอบสีขาว |
| C | `icon-c.svg` / `icon-c-1024.png` | พื้นเข้ม + กระเป๋าเงินไล่สี Aurora (กลับขั้วจากแบบ A) + halo เรืองรอบ |

`preview-sheet.png` — ภาพรวมเปรียบเทียบทั้ง 3 แบบ ที่ 180px และ 60px บนพื้นหลังมืด/สว่าง

## ที่มาของ asset

- สร้างเองทั้งหมด (SVG เขียนมือ, เรนเดอร์ PNG 1024px ด้วย cairosvg) — ไม่มีส่วนประกอบจาก stock/font ภายนอก จึงไม่ติด license
- ไม่มีข้อความ/ตัวอักษรในไอคอน (หลีกเลี่ยงปัญหา font embedding)

## ขั้นถัดไป (หลังเจ้าของเลือก)

1. เจ้าของเลือกแบบ (ตอบบน issue ATLA-621 หรือแชท)
2. แบบที่เลือกจะถูกใส่ในใบ implement โปลิช (ATLA-620 scope) — generate ชุด AppIconSet ทุกขนาด iOS (1024 → 20px @2x/@3x) แทนที่ `mobile/assets/expo.icon/` หรือตั้ง `expo.icon` ใน `mobile/app.json`
3. ถ้าใช้ SVG ต้นฉบับตรง ๆ แนะนำ export PNG 1024×1024 (opaque, ไม่มี alpha) ก่อนใส่ AppIconSet ตามข้อกำหนดของ App Store Connect
