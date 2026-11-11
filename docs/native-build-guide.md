# คู่มือ Build & ติดตั้ง แอป Expense Tracker Native บน Mac + iPhone

> สำหรับเจ้าของ — ใช้กับ **MacBook Pro M5** + **iPhone 17 Pro Max** (iOS 26)
> ลงชื่อด้วย **Apple ID ฟรี** (ไม่เสียค่าใช้จ่าย) ติดตั้งได้เฉพาะเครื่อง iPhone ของเจ้าของ
> เอกสารนี้เขียนให้คนที่ "ไม่ใช่ dev" ทำตามได้ทีละขั้น — คัดลอกคำสั่งในกล่องไปวางใน Terminal ได้เลย

---

## 0. ภาพรวม — ต้องเตรียมอะไรบ้าง

| อุปกรณ์ / บัญชี | ใช้ทำอะไร |
|---|---|
| MacBook Pro M5 | เครื่อง build แอป (ติดตั้ง Xcode + Node.js) |
| iPhone 17 Pro Max + สาย USB-C | เครื่องที่ติดตั้งแอป (ต่อสายครั้งแรก) |
| Apple ID ฟรี (อีเมลอะไรก็ได้) | ใช้ลงชื่อแอป — ใช้ Apple ID เดียวกันทั้งบน Mac และใน AltStore |
| Wi-Fi วงเดียวกัน (Mac + iPhone) | ใช้ตอน build ผ่านอากาศ และตอน AltStore refresh อัตโนมัติ |

**เส้นทางทั้งหมด (ทำตามลำดับ):**

1. เตรียม Mac — ติดตั้ง Xcode + CocoaPods + Node.js (ทำครั้งเดียว, ~1 ชม. ส่วนใหญ่คือรอดาวน์โหลด)
2. ล็อกอิน Apple ID ใน Xcode (ทำครั้งเดียว)
3. เปิด Developer Mode บน iPhone (ทำครั้งเดียว)
4. Build และติดตั้งแอปลง iPhone (ทำทุกครั้งที่มีเวอร์ชันใหม่)
5. ติดตั้ง AltStore + ตั้ง refresh อัตโนมัติ (ทำครั้งเดียว — แต่ต้องปล่อยให้มันทำงานสม่ำเสมอ)

---

## 1. ข้อจำกัดของ Apple ID ฟรี — อ่านก่อนเริ่ม (สำคัญ)

การลงชื่อด้วย Apple ID ฟรี ("free provisioning") มีกติกาที่ Apple กำหนด ไม่เกี่ยวกับแอปหรือ repo:

- **แอปหมดอายุทุก 7 วัน** — หมดอายุแล้วไอคอนจะเทา กดเปิดไม่ได้ ต้อง **refresh** (หัวข้อ 6) หรือ build ใหม่
- **จำกัด 10 App ID ต่อ 7 วัน** — โปรเจกต์นี้ใช้ 3 ช่อง: AltStore (1) + แอปหลัก (1) + widget extension (1 — ต่ออายุ App ID ของตัวเอง ไม่แชร์ช่องกับแอปหลัก ดู §3.1) รวมยังอยู่ในเพดาน 10 สบายๆ แต่ถ้า build ล้มเหลวพร้อมข้อความเกี่ยวกับ "App ID limit" คือโดนเพดานนี้ — ทางแก้คือ **รอให้ครบ 7 วัน** นับจากวันที่สร้าง App ID เก่า เพื่อให้ App ID เก่าหมดอายุและถูกปล่อยคิวเอง (บัญชีฟรีไม่มีหน้าจัดการ Identifiers บน developer.apple.com ให้ลบมือ)
- **ติดตั้งได้สูงสุด 3 เครื่อง iOS ต่อ Apple ID ฟรี** และ **ไม่เกิน 3 แอป active ต่อเครื่อง iPhone หนึ่งเครื่อง** — AltStore + แอป Expense Tracker = 2 ช่อง พอดีขอบ ถ้าเพิ่ม SideStore จะครบ 3 พอดี — จะติดตั้งแอปฟรีอื่นเพิ่มจาก 3 นี้ไม่ได้จนกว่าจะลบแอปตัวใดตัวหนึ่งออกจากเครื่อง
- **ไม่มี Push Notification / iCloud** — แอปนี้ไม่ใช้ของพวกนี้อยู่แล้ว ไม่มีผล
- ถ้าวันหน้าเริ่มใช้งานจริงจัง อัปเกรดเป็น Apple Developer ($99/ปี) แล้วแจกผ่าน TestFlight ได้ — app ไม่หมดอายุ 7 วันอีกต่อไป (แยกตัดสินใจภายหลัง)

---

## 2. เตรียม Mac (ทำครั้งเดียว)

### 2.1 ติดตั้ง Xcode

1. เปิด **App Store** บน Mac ค้นหา "Xcode" แล้วกด **Get / Install** (ตัวใหญ่หลาย GB — ใช้ Wi-Fi เสถียร)
   - สำหรับ iPhone 17 Pro Max (iOS 26) ต้องใช้ **Xcode 26 ขึ้นไป** — เวอร์ชันล่าสุดใน App Store ใช้ได้เลย
2. เปิด Xcode ครั้งแรก มันจะขอติดตั้ง "additional components" — กดยอมรับ/อนุญาตตามที่ขอ แล้วรอจบ
3. รับข้อตกลง license ด้วยคำสั่ง (เปิด **Terminal** แล้ววาง):

```bash
sudo xcode-select --switch /Applications/Xcode.app
sudo xcodebuild -license accept
```

(จะถามรหัสเครื่อง Mac — พิมพ์แล้วกด Enter, ตอนพิมพ์รหัสจะไม่ขึ้นจอ ถือว่าปกติ)

### 2.2 ติดตั้ง CocoaPods (dependency ของ build iOS — Mac เปล่าไม่มี)

`npx expo run:ios` ต้องเรียกใช้ CocoaPods ตอนเตรียมโครง iOS — Mac ที่เพิ่งซื้อมาใหม่จะยังไม่มี ต้องติดตั้งก่อน (ผ่าน Homebrew):

1. ติดตั้ง **Homebrew** ก่อนถ้ายังไม่มี — เปิด https://brew.sh คัดลอกคำสั่งติดตั้งบนหน้าเว็บมาวางใน Terminal (ปกติเป็นบรรทัดเดียวขึ้นต้นด้วย `/bin/bash -c`)
2. ติดตั้ง CocoaPods:

```bash
brew install cocoapods
```

3. ตรวจว่าติดตั้งสำเร็จ:

```bash
pod --version
```

(ต้องขึ้นเลขเวอร์ชัน เช่น `1.15.x`)

### 2.3 ติดตั้ง Node.js (ตัวรันโปรเจกต์ Expo)

1. เปิด https://nodejs.org เลือกดาวน์โหลด **LTS** สำหรับ macOS (Apple Silicon)
2. เปิดไฟล์ .pkg ที่ดาวน์โหลดมา กด Continue → Install ตามปกติ
3. ตรวจว่าติดตั้งสำเร็จ:

```bash
node --version
```

(ต้องขึ้นเลขเวอร์ชัน เช่น `v22.x.x`)

### 2.4 ล็อกอิน Apple ID ฟรีใน Xcode

1. เปิด **Xcode** → เมนู **Xcode → Settings…** (แท็บ Accounts)
2. กดปุ่ม **+** มุมล่างซ้าย → **Apple ID…** → ล็อกอินด้วย Apple ID ฟรีของเจ้าของ
3. พอล็อกอินสำเร็จ จะเห็นชื่อตัวเองในรายการ และมี "Personal Team" อยู่ข้างหลัง — นั่นคือทีมลงชื่อฟรีของเรา

> **หมายเหตุสำหรับทีม implement:** ค่าที่ต้องฝังในโปรเจกต์ Expo ระบุไว้ในหัวข้อ 3 — เจ้าของไม่ต้องแก้ไฟล์เอง

### 2.5 เช็คสิทธิ์ Terminal (ครั้งเดียว)

ครั้งแรกที่รันคำสั่ง build Terminal อาจขอสิทธิ์เข้าถึงโฟลเดอร์ต่างๆ — กด **OK / Allow** ทุกครั้ง และถ้า macOS ขึ้นว่า "Terminal ต้องการควบคุม Xcode" ให้ยอมรับใน System Settings → Privacy & Security

---

## 3. Spec โครง Expo สำหรับ run on device (สำหรับทีม implement — เจ้าของไม่ต้องทำ)

> ส่วนนี้เป็น **spec ที่โค้ดต้องมีตั้งแต่อยู่ใน repo** เพื่อให้เจ้าของแค่รันคำสั่งในหัวข้อ 4 ก็ติดตั้งได้ โดยไม่ต้องแก้ค่า signing เองเลย ทีม implement ยึดค่านี้ตั้งแต่ตั้งโปรเจกต์ (`mobile/` ใน repo เดียวกัน)

### 3.1 app.json (ตัวหลัก)

```jsonc
{
  "expo": {
    "ios": {
      "bundleIdentifier": "com.quantumatr.expensetracker",
      "appleTeamId": "<PERSONAL_TEAM_ID ของเจ้าของ>", // ดูวิธีหาข้างล่าง — ใส่ placeholder ไว้ก่อนได้
      "buildNumber": "1",
      "infoPlist": {
        // ไม่ต้องใส่สิทธิ์เกินจำเป็น — free account ใช้ push/iCloud ไม่ได้
      }
    },
    "plugins": [
      // widget extension (Swift/WidgetKit) — plugin ใน repo: mobile/plugins/with-widget-extension
      // สร้าง target "ExpenseTrackerWidget" (bundle id <bundleIdentifier>.widget) อัตโนมัติตอน prebuild
      [
        "expo-build-properties",
        { "ios": { "deploymentTarget": "17.0" } }
      ],
      "./plugins/with-widget-extension"
    ]
  }
}
```

- **bundleIdentifier:** ใช้ `com.quantumatr.expensetracker` ตามตัวอย่าง หรือเปลี่ยนได้ แต่ห้ามใช้ชื่อที่ Apple จองไว้ (ขึ้นต้น `com.apple.` ฯลฯ) — เจ้าของไม่ต้องแก้
- **widget extension:** bundle id ต้องเป็น `com.quantumatr.expensetracker.widget` (ต่อท้ายด้วย `.widget` เสมอ) — หมายเหตุโควตา: widget extension ได้ **App ID ของตัวเองแยกจากแอปหลัก** (bundle id ต่างกัน = App ID คนละช่อง) — โปรเจกต์นี้รวมใช้ 2 ช่อง (แอปหลัก + widget) ยังสบายในเพดาน 10 App ID/7 วันของบัญชีฟรี (ดู §1)
- **appleTeamId:** รับค่าจริงมาจากเจ้าของหลังเจ้าของล็อกอิน Apple ID ใน Xcode แล้ว (วิธีดู: Xcode → Settings → Accounts → กดทีม Personal Team → ดู Team ID) — หรือปล่อยให้ automatic signing หาเองโดยไม่ใส่ค่านี้ก็ได้ ถ้าเครื่องเจ้าของมีทีมเดียว

### 3.2 Entitlements ที่ต้องมี (และห้ามมี)

| ไฟล์ / target | Entitlement | เหตุผล |
|---|---|---|
| แอปหลัก + widget extension | `App Groups` = `group.com.quantumatr.expensetracker` | widget อ่านยอดวันนี้จาก app group ร่วมกับแอป — Apple ID ฟรี **ใช้ App Groups ได้** เมื่อ automatic signing จัดการให้ |
| ทุก target | — | **ห้าม** เปิด Push Notifications, iCloud, Associated Domains — free account ไม่รองรับ จะ build ไม่ผ่าน |

ชื่อ app group ต้องขึ้นต้นด้วย `group.` และเลียน bundle id ของแอป — ค่านี้ต้องตรงกันทั้งสอง target เป๊ะๆ

### 3.3 Signing ให้ "เจ้าของแตะไม่ได้ แก้ไม่ต้องแก้"

- ใช้ **automatic signing** (`CODE_SIGN_STYLE = Automatic`) ทั้งแอปหลักและ widget — ค่า default ของ `expo prebuild`
- ไม่ฝัง provisioning profile ไฟล์ .mobileprovision ลง repo — ให้ Xcode จัดการเองตอนเจ้าของ build
- ผลลัพธ์ที่รับประกัน: เจ้าของรัน `npx expo run:ios --device` (หัวข้อ 4) แล้ว Xcode ขอสิทธิ์ signing เองหมด — เจ้าของแค่เลือกทีม "Personal Team" ถ้ามันถามครั้งแรกครั้งเดียว

### 3.4 สคริปต์ช่วยเจ้าของ (ใส่ใน repo แล้ว)

Script นี้อยู่ใน `mobile/package.json` ของ repo แล้ว — คำสั่งของเจ้าของสั้นที่สุด:

```jsonc
{
  "scripts": {
    "device": "expo run:ios --device"
  }
}
```

เจ้าของจะได้คำสั่งเดียว: `npm run device` (แต่คู่มือนี้จะเขียนคำสั่งเต็มไว้ให้เผื่อใช้ตรง ๆ)

---

## 4. Build และติดตั้งลง iPhone (ทำทุกครั้งที่มีเวอร์ชันใหม่)

### 4.1 เตรียม iPhone (ครั้งแรก)

1. **เปิด Developer Mode บน iPhone:**
   - ต่อ iPhone เข้า Mac ด้วยสาย USB-C ครั้งแรก แล้วกด **Trust** ทั้งสองเครื่องเมื่อมันถาม
   - บน iPhone: **Settings → Privacy & Security → Developer Mode** → เปิด → เครื่องจะขอรีสตาร์ท — กดตกลง
   - ถ้าเมนู Developer Mode ยังไม่โผล่: ต่อสายรอไว้ แล้วลองรัน build หนึ่งครั้ง (ข้อ 4.2) — iOS จะเตรียมเมนูนี้ให้เมื่อเจอการเชื่อมกับ Xcode
2. บน Mac ถ้าถามเรื่อง "Allow access to device data" ให้กด Allow

### 4.2 รัน build

เปิด **Terminal** บน Mac แล้ววางทีละบรรทัด (ครั้งแรกใช้เวลานาน 10–20 นาที เพราะดาวน์โหลด dependencies — ครั้งต่อไปเร็วมาก):

> **หมายเหตุ:** โฟลเดอร์ `mobile/` มีใน repo แล้ว — รันคำสั่งด้านล่างได้เลย ไม่ต้องสร้างโครงเอง (ครั้งแรก `expo run:ios` จะเรียก `expo prebuild` สร้างโครง iOS รวม widget target ให้เอง แล้วต่อด้วย CocoaPods — ใช้เวลานานกว่าครั้งต่อไป)

> **หมายเหตุ (ATLA-622 Visual polish):** แอปเพิ่ม native module ใหม่ 2 ตัว (`expo-haptics`, `expo-linear-gradient`) — ครั้งแรกหลังอัปเดตนี้ **ต้อง build ใหม่เต็มรอบ** ตามคำสั่งด้านบน (`npm install` แล้ว `npx expo run:ios --device` จะรัน pods ให้เอง) อย่าใช้แอปเก่าในเครื่องแบบ JS reload อย่างเดียว เพราะ module ใหม่จะหายตอนรัน ขั้นตอนอื่นไม่มีอะไรเปลี่ยน

> **หมายเหตุ (ATLA-638 W1 — local-first):** แอปเพิ่ม native module ใหม่อีก 3 ตัว (`expo-sqlite`, `expo-file-system`, `expo-sharing`) และ **ไม่มีหน้าล็อกอินแล้ว** — ข้อมูลทั้งหมดเก็บใน SQLite บนเครื่อง iPhone (สำรอง/ย้ายเครื่องผ่านเมนู "ข้อมูล" ในแอป) ครั้งแรกหลังอัปเดตนี้ต้อง build เต็มรอบเหมือนหมายเหตุด้านบน — แอปใช้ได้ไม่ต้องมีอินเทอร์เน็ต (ประวัติจากเว็บเดิมนำเข้าได้ครั้งเดียวผ่านเมนู "นำเข้าข้อมูลจาก server เก่า (.db)" — ถามไฟล์ backup จาก Mika ได้)

```bash
cd <พาธโฟลเดอร์ expense-tracker>/mobile
npm install
npx expo run:ios --device
```

- ระบบจะถามเลือก **เครื่อง iPhone ของเจ้าของ** — พิมพ์หมายเลขที่ชี้มันแล้วกด Enter
- ถ้ามันถามเลือก **development team** ครั้งแรกครั้งเดียว — เลือกทีมชื่อตัวเจ้าของ (ที่มีคำว่า *Personal Team*)
- พอขึ้น `Build Succeeded` แอปจะติดตั้งและเปิดใน iPhone เอง

**Release build (ใช้งานประจำ — ไม่ต้องเสียบสาย/Metro):** คำสั่งข้างบนเป็น build สำหรับพัฒนา (แอปคุยกับ dev server บน Mac ตอนเปิดจาก Xcode ได้) — เมื่อ build สำเร็จแล้วต้องการตัวใช้งานจริงที่ JS bundle ฝังในแอปเลย เปิดจากไอคอนใน Home screen ได้เลยโดยไม่ต้องต่อ Mac หรือใช้ build Release:

```bash
cd <พาธโฟลเดอร์ expense-tracker>/mobile
npx expo run:ios --device --configuration Release
```

(ตัว Release ก็หมดอายุ 7 วันเหมือนกันตามกติกา Apple ID ฟรี — refresh ผ่าน AltStore เหมือนเดิม หัวข้อ 6)

### 4.3 ถ้า build แล้วติดตั้งไม่ผ่าน / เปิดแอปไม่ได้

iPhone อาจขึ้นว่า "Untrusted Developer" — ปลดล็อกได้ทันที:

- บน iPhone: **Settings → General → VPN & Device Management** → กด **Apple Development: (อีเมลเจ้าของ)** → กด **Trust**
- หลังจากนั้นกดไอคอนแอปได้ปกติ

> ทางเลือกผ่าน Xcode: เปิดโปรเจกต์ `mobile/ios/*.xcworkspace` ด้วย Xcode → เลือกเครื่อง iPhone ด้านบน → กดปุ่ม ▶ (Run) — ได้ผลเหมือนกัน ใช้เมื่ออยากดู error ยาว ๆ หรือเลือก team ด้วยหน้าจอกราฟิก (Signing & Capabilities ของทุก target)

### 4.4 Widget บนหน้า Home

1. กดค้างที่พื้นหลัง Home screen จนแอปสั่น → กด **+** มุมบนซ้าย
2. ค้นหา "Expense Tracker" → เลือกขนาด widget → **Add Widget**
3. ถ้า widget ขึ้นว่า "ไม่มีข้อมูล" — เปิดแอปหลัก 1 ครั้ง แล้วรอ widget รีเฟรช (ปกติไม่เกิน 1–2 นาที)

---

## 5. สรุปค่าที่ต้องเปิดบนเครื่อง (checklist เทียบเร็ว)

**บน iPhone:**
- [ ] Developer Mode: Settings → Privacy & Security → Developer Mode → ON
- [ ] Trust developer profile: Settings → General → VPN & Device Management → Trust
- [ ] (สำหรับ AltStore) Background App Refresh: Settings → General → Background App Refresh → ON (Wi-Fi ก็พอ)

**บน Mac:**
- [ ] Xcode ติดตั้งแล้ว + เปิดครั้งแรกจบ "additional components" แล้ว
- [ ] Apple ID ล็อกอินแล้วใน Xcode → Settings → Accounts (มี Personal Team)
- [ ] CocoaPods ติดตั้งแล้ว (`pod --version` ขึ้นเลข — §2.2)
- [ ] Node.js ติดตั้งแล้ว (`node --version` ขึ้นเลข)
- [ ] `sudo xcodebuild -license accept` รันแล้ว

**เครือข่าย:**
- [ ] Mac กับ iPhone อยู่ Wi-Fi เดียวกัน (ใช้ตอน build ผ่านอากาศ และตอน AltStore refresh อัตโนมัติ)

---

## 6. AltStore / SideStore — ต่ออายุแอปทุก 7 วันอัตโนมัติ

แอปที่ลงชื่อด้วย Apple ID ฟรีหมดอายุทุก 7 วัน AltStore คือตัวกด "ต่ออายุ" ให้อัตโนมัติ เลือกใช้ตัวใดตัวหนึ่ง:

| | AltStore | SideStore |
|---|---|---|
| ต้องมี Mac ตอน refresh | ต้อง (AltServer เปิดค้างไว้บน Mac) | **ไม่ต้อง** (refresh ในเครื่อง iPhone เอง) |
| ความยากตอนติดตั้ง | ง่ายกว่า | ตั้งค่าเพิ่มหนึ่งสเต็ป (VPN stub) |
| เงื่อนไขร่วม | iPhone ต้องต่อ Wi-Fi วงเดียวกับ Mac | เกือบทุกที่ |

**แนะนำ:** เริ่มด้วย **AltStore** (ตรงไปตรงมากว่า) ถ้าวันหน้าเจ้าของไม่สะดวกเปิด Mac ไว้ ค่อยย้ายไป SideStore

### 6.1 ติดตั้ง AltStore (ทำครั้งเดียว)

1. **บน Mac:** เปิด https://altstore.io → ดาวน์โหลด **AltServer for macOS** → เปิดไฟล์ .zip แล้วลาก **AltServer.app** ไปไว้ในโฟลเดอร์ Applications
2. เปิด AltServer (จะเห็นไอคอนรูปข้าวในแถบเมนูด้านบนขวา)
   - แนะนำให้ตั้งให้เปิดเองทุกครั้งที่เปิดเครื่อง: คลิกขวาไอคอน AltServer → มีตัวเลือก **Launch at Login** (สำคัญมาก — ถ้า Mac ปิดอยู่ จะ refresh ไม่ได้)
3. ต่อ iPhone เข้า Mac ด้วยสาย (ครั้งเดียวพอ)
4. คลิกไอคอน AltServer ในแถบเมนู → **Install AltStore** → เลือก **iPhone ของเจ้าของ**
5. มันจะถาม **Apple ID ฟรี** — ใส่ Apple ID **เดียวกับที่ล็อกอินใน Xcode** (ข้อ 2.4) และรหัส app-specific password:
   - สร้าง app-specific password ที่ https://appleid.apple.com → Sign-In and Security → **App-Specific Passwords** → กด **+** ตั้งชื่อว่า "AltStore" → คัดลอกรหัสที่ได้มาวาง
6. รอจน AltStore โผล่เป็นแอปบน iPhone (ถ้า iPhone ขึ้น "Untrusted Developer" ให้ trust ตามข้อ 4.3)

### 6.2 ติดตั้งแอป Expense Tracker ผ่าน AltStore (ทางเลือกที่ไม่ต้อง build เอง)

> ทางนี้เหมาะเมื่อทีมส่งไฟล์ `.ipa` มาให้ — ถ้าเจ้าของ build เองตามข้อ 4 อยู่แล้ว ข้ามส่วนนี้ได้

1. บน iPhone เปิดแอป **AltStore**
2. กดปุ่ม **+** มุมบนขวา → เลือกไฟล์ `ExpenseTracker.ipa` (จาก AirDrop / ไฟล์)
3. AltStore จะลงชื่อและติดตั้งให้เอง (ใช้ Apple ID เดียวกับตอนตั้ง AltStore)

### 6.3 ตั้ง refresh อัตโนมัติ 7 วัน (ทำครั้งเดียว แล้วลืมมันไป)

เงื่อนไขที่ refresh อัตโนมัติจะทำงาน: **iPhone อยู่ Wi-Fi เดียวกับ Mac ที่เปิด AltServer ค้างไว้** (และ AltStore เปิด background refresh ไว้) — ตั้งค่าดังนี้:

1. บน iPhone เปิดแอป **AltStore** → แท็บ **Settings**
2. เปิด **"Background Refresh"** (หรือ "Refresh Automatically")
3. เปิด **"WiFi Refresh"** — ให้ AltStore refresh เองเมื่อเจอ AltServer บน Wi-Fi เดียวกัน (ไม่ต้องเสียบสาย)
4. ตรวจว่า Apple ID ที่แสดงใน AltStore = Apple ID ฟรีของเจ้าของ (ถ้าหลาย ID ให้เลือกใช้ ID เดียวกับตอน build)
5. ใน AltServer บน Mac: คลิกไอคอน → ติ๊ก **Launch at Login** และปล่อยให้เครื่อง Mac ต่อไฟค้างเวลากลางคืน

**กติกาของ Apple:** แอปหมดอายุ 7 วันหลังลงชื่อ — AltStore จะ refresh ให้ก่อนครบ 3 วันหลังสุดโดยอัตโนมัติ วิธี refresh มือถือ:

- เปิดแอป **AltStore** → แท็บ **My Apps** → กดปุ่ม **Refresh All** (มุมขวาบน)
- ทำได้ทุกเมื่อที่ iPhone เห็น AltServer (Wi-Fi เดียวกัน) หรือเสียบสายเข้า Mac

### 6.4 SideStore (ทางเลือก refresh โดยไม่ต้องมี Mac)

ถ้าวันหน้าต้องการ refresh ตอน Mac ปิด:

1. ติดตั้ง SideStore ผ่าน AltStore ก่อน (AltStore → Sources → หา "SideStore")
2. ติดตั้งแอป **WireGuard** จาก App Store — SideStore ใช้ VPN stub ปลอมเพื่อทำงานในเครื่อง (ไม่มีทราฟฟิกออกอินเทอร์เน็ตจริง)
3. ใน SideStore กด **Pair with JitterbugPair / import pairing file** ตามคู่มือในแอป (ต้องต่อสายกับ Mac ครั้งเดียวตอนสร้าง pairing file)
4. เปิด toggle VPN ของ WireGuard ทุกครั้งก่อน refresh — แอปจะต่ออายุตัวเองได้แม้ไม่มี Mac

> SideStore มีขั้นตอน pairing ที่เปลี่ยนบ่อยตามเวอร์ชัน — ใช้คู่มือล่าสุดใน https://sidestore.io/#get-started เป็นหลัก

---

## 7. ปัญหาที่เจอบ่อย + วิธีแก้

| อาการ | สาเหตุ | วิธีแก้ |
|---|---|---|
| แอปเปิดไม่ได้ ไอคอนเทา | แอปหมดอายุ 7 วัน | เปิด AltStore → Refresh All หรือ build ใหม่ (ข้อ 4.2) |
| "Untrusted Developer" | ยังไม่ได้ trust profile | ข้อ 4.3 — Settings → General → VPN & Device Management → Trust |
| เมนู Developer Mode ไม่มี | iOS ยังไม่รู้จักเครื่อง dev | เสียบสาย + รัน build หนึ่งครั้ง แล้วเมนูจะโผล่ (ข้อ 4.1) |
| Build fail: บ่นหา `pod` / "CocoaPods not found" | Mac ยังไม่ได้ติดตั้ง CocoaPods | ติดตั้งตาม §2.2 (`brew install cocoapods`) แล้วรัน build ใหม่ |
| Build fail: "App ID limit" | โดนเพดาน 10 App ID ของบัญชีฟรี | รอให้ครบ 7 วันนับจากวันสร้าง App ID เก่า ให้ App ID เก่าหมดอายุเอง (บัญชีฟรีลบมือไม่ได้ — ไม่มีหน้าจัดการ Identifiers) |
| Build fail: บ่นเรื่อง signing / team | ยังไม่ได้เลือก Personal Team | เปิด `mobile/ios/*.xcworkspace` ใน Xcode → ทุก target → Signing & Capabilities → เลือก Personal Team แล้ว build ใหม่ |
| `expo run:ios` บ่นหา device | iPhone ยังไม่ Trust เครื่อง Mac / สายหลวม | ปลด-เสียบสาย กด Trust ใหม่ หรือเสียบตรง (ไม่ผ่าน hub) |
| AltStore refresh ไม่ยอมทำงาน | Mac ปิด / AltServer ไม่ได้เปิด / ต่าง Wi-Fi | เปิด Mac + AltServer (Launch at Login) + Wi-Fi วงเดียวกัน แล้วกด Refresh All มือหนึ่งครั้งเพื่อบังคับ |
| AltStore ถาม app-specific password | ปกติ — Apple บังคับสำหรับการลงชื่อ | สร้างที่ appleid.apple.com (ข้อ 6.1 ขั้น 5) |
| Widget ขึ้น "ไม่มีข้อมูล" | app group ยังไม่ sync | เปิดแอปหลัก 1 ครั้ง รอ 1–2 นาที ถ้ายังไม่ได้ ลบ widget แล้วใส่ใหม่ |

---

## 8. สรุปคำสั่งที่เจ้าของใช้จริง (ท่องไว้)

```bash
# ติดตั้งแอปลง iPhone (ทุกครั้งที่มีเวอร์ชันใหม่)
cd <พาธ expense-tracker>/mobile
npm install
npx expo run:ios --device

# ต่ออายุแอปเมื่อใกล้หมด 7 วัน (หรือรอ AltStore ทำเอง)
# เปิดแอป AltStore บน iPhone → My Apps → Refresh All
```

จบ — แอปจะอยู่กับ iPhone ตลอด ตราบใดที่ AltStore refresh ได้ทุกสัปดาห์ (Mac เปิดค้าง + Wi-Fi เดียวกัน)
