# Sheet Dashboard

แดชบอร์ดสำเร็จรูปสำหรับ **Google Sheet → CSV** ใช้ Vite + React + TypeScript + PapaParse  
deploy ได้ทันทีบน **Cloudflare Pages** (static site เท่านั้น ไม่ต้องมี backend)

---

## 1. เตรียม Google Sheet ให้เป็น CSV สาธารณะ

1. เปิด Google Sheet ของคุณ
2. ไปที่เมนู **File → Share → Publish to web**
3. เลือก:
   - แท็บ **Link**
   - เลือกชีต (sheet/tab) ที่ต้องการ
   - เลือกฟอร์แมตเป็น **Comma-separated values (.csv)**
4. กด **Publish** แล้วยืนยัน
5. คัดลอก URL ที่ได้ จะมีหน้าตาประมาณ:

```
https://docs.google.com/spreadsheets/d/e/2PACX-XXXXXXXXXXXX/pub?gid=0&single=true&output=csv
```

> หมายเหตุ: ใช้ URL จาก **Publish to web** เท่านั้น อย่าใช้ลิงก์ปกติของชีต

### โครงสร้างคอลัมน์ที่แนะนำ

ระบบจะตรวจหาให้อัตโนมัติ (ไม่จำเป็นต้องตั้งชื่อตรงเป๊ะ — ใช้คำใกล้เคียงได้ ทั้งภาษาไทยและอังกฤษ):

| ชนิด | ตัวอย่างชื่อคอลัมน์ |
|---|---|
| วันที่ | `date`, `timestamp`, `created_at`, `วันที่` |
| ชื่อ/รายการ | `name`, `title`, `item`, `product`, `ชื่อ`, `รายการ`, `จังหวัด` |
| ยอด/จำนวน | `amount`, `value`, `count`, `qty`, `price`, `total`, `จำนวน`, `ยอด`, `รวม`, `ทั้งหมด` |
| สถานะ/หมวด | `status`, `category`, `type`, `หมวดหมู่`, `สถานะ`, `โซน`, `zone`, `region`, `ภาค` |

**คอลัมน์ตัวเลขทุกคอลัมน์** (เช่น เป้า, ยอดสมทบ ฯลฯ) จะถูกตรวจจับอัตโนมัติและแสดงเป็น KPI cards (ผลรวม + ค่าเฉลี่ย) สูงสุด 3 คอลัมน์แรก

ถ้าไม่มีคอลัมน์เหล่านี้ ระบบจะแสดงข้อมูลทั้งหมดในรูปตารางอัตโนมัติ

---

## 2. ตั้งค่า Environment Variable

คัดลอกไฟล์ตัวอย่าง:

```bash
cp .env.example .env
```

แก้ไฟล์ `.env`:

```
VITE_SHEET_CSV_URL=https://docs.google.com/spreadsheets/d/e/2PACX-1vTGS7nJ_xIB6iHNBYAShwPnSYmdIGpNKJvh1ixebO9Tm9EwvVXLYH3SlgTORn1zbBBxNLbGkp7HU9sn/pub?gid=1069849174&single=true&output=csv
```

> ถ้าไม่ได้ตั้งค่า ตัวแอปจะใช้ **ข้อมูลตัวอย่าง** เพื่อให้ดู preview ได้

---

## 3. รันบนเครื่อง (Local Dev)

ติดตั้งแพ็กเกจและรัน dev server:

```bash
npm install
npm run dev
```

เปิดที่ http://localhost:5173

คำสั่งอื่น:

```bash
npm run build     # build เป็น static ลงโฟลเดอร์ dist/
npm run preview   # ดูผลลัพธ์หลัง build
```

---

## 4. Deploy บน Cloudflare Pages

### วิธีที่ 1: Connect Git repo (แนะนำ)

1. push โค้ดขึ้น GitHub / GitLab
2. ไปที่ [Cloudflare Dashboard → Pages → Create a project](https://dash.cloudflare.com/) แล้วเชื่อม repo
3. ตั้งค่า build:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Root directory**: `/` (หรือโฟลเดอร์โปรเจกต์ ถ้าอยู่ใน monorepo)
4. ใน **Environment variables** → เพิ่ม:
   - Key: `VITE_SHEET_CSV_URL`
   - Value: URL CSV จาก Google Sheet
   - ⚠️ ตั้งค่าทั้ง **Production** และ **Preview** environment
5. กด **Save and Deploy**

> ทุกครั้งที่อัปเดตข้อมูลใน Google Sheet ผู้ใช้กด **Refresh** ที่หน้าเว็บก็จะดึงข้อมูลใหม่ทันที (ไม่ต้อง redeploy)

### วิธีที่ 2: Wrangler / Direct upload

```bash
npm run build
npx wrangler pages deploy dist
```

อย่าลืมตั้งค่า env var บน dashboard ของ Pages เช่นเดียวกัน

---

## 5. โครงไฟล์โปรเจกต์

```
dashboard-sheet/
├─ src/
│  ├─ App.tsx          # หน้า dashboard หลัก: KPI / category / table
│  ├─ csv.ts           # fetch + parse CSV ด้วย PapaParse
│  ├─ normalize.ts     # detect & map คอลัมน์ยืดหยุ่น
│  ├─ demo.ts          # ข้อมูลตัวอย่างเมื่อยังไม่ตั้งค่า env
│  ├─ types.ts         # Row / NormalizedData
│  ├─ styles.css       # design system: dark, responsive
│  └─ main.tsx
├─ .env.example
├─ index.html
├─ package.json
├─ tsconfig.json
└─ vite.config.ts
```

ปรับแต่งง่าย — แค่แก้ `normalize.ts` (เพิ่ม synonym) หรือ `App.tsx` (เพิ่มกราฟ/คอลัมน์ KPI) ตามต้องการ

---

## License

MIT
