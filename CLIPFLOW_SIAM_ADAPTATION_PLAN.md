# Clipflow Siam Adaptation Plan

## Decision

นำโครงสร้าง Web App เดิมของ Clipflow มาปรับเป็น Project Siam Universe โดยรักษาระบบ Auth, Workspace, Supabase, Project, Storyboard, Scene, Generation Job และ Storage ที่มีอยู่แล้ว

## สิ่งที่ใช้ต่อได้

- Next.js 16 + React
- Supabase Auth และ RLS
- Workspace และสมาชิก
- Project / Storyboard / Scene
- Generation Jobs และสถานะการผลิต
- Generated Assets และ Supabase Storage
- หน้า Scene Review และ Final / Posting Kit

## สิ่งที่ต้องปรับ

- เปลี่ยนจาก Product-centric เป็น Universe / Season / Episode
- Scene รองรับภาพตั้งต้นและ Prompt สำหรับ Google Flow
- ดาวน์โหลดภาพและ Prompt แยกรายซีน
- เพิ่มภาษาเสียงไทยและซับอังกฤษ
- เพิ่ม Continuity Note โดยเฉพาะ Scene Discovery → Knowledge
- เพิ่ม Prompt เพลง BG สำหรับ Suno
- เพิ่ม Cover Image พร้อมดาวน์โหลด
- เพิ่ม Caption และ Hashtags พร้อมปุ่มคัดลอก
- รองรับ Episode ใหม่โดยไม่ Hardcode Episode 001

## การจัดเก็บ

- GitHub: source code, schema, migrations, prompts และเอกสาร
- Supabase Database: Universe, Seasons, Episodes, Scenes, Prompts และสถานะ
- Supabase Storage: ภาพตั้งต้น, วิดีโอ, เสียง, ซับ, รูปปก และไฟล์ส่งออก

## หลักการทำงาน

Clipflow เตรียมภาพและ Prompt รายซีนให้ผู้ใช้นำไปสร้างใน Google Flow ด้วยตัวเอง จากนั้นอัปโหลดวิดีโอกลับเข้าระบบเพื่อจัดเก็บ ตรวจ และประกอบต่อ

## ลำดับ MVP

1. ปรับข้อมูล Project ให้รองรับ Universe / Season / Episode
2. ปรับหน้า Scenes เป็น Scene Workbench
3. ต่อภาพและ Prompt จาก Supabase Storage / Database
4. เพิ่มปุ่มดาวน์โหลดรายซีน
5. เพิ่มหน้า Music Prompt, Cover, Caption และ Hashtags
6. ทดสอบ Auth, RLS, Storage และ Responsive UI
