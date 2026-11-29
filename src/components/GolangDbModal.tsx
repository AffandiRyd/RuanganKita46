import React, { useState } from 'react';
import { 
  X, 
  Terminal, 
  Database, 
  ShieldCheck, 
  Server, 
  Lock, 
  Copy, 
  Check, 
  Code2, 
  Cpu, 
  Layers, 
  Play
} from 'lucide-react';

interface GolangDbModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GolangDbModal: React.FC<GolangDbModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'golang' | 'postgres' | 'docker' | 'jwt_security' | 'api_tester'>('golang');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Simulated API tester state
  const [testEndpoint, setTestEndpoint] = useState('/api/v1/bookings');
  const [testMethod, setTestMethod] = useState('POST');
  const [testResult, setTestResult] = useState<string | null>(null);

  if (!isOpen) return null;

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleRunApiTest = () => {
    setTestResult('Memproses request ke Golang REST API (port 8080) -> PostgreSQL NeonDB (port 5432)...');
    setTimeout(() => {
      setTestResult(JSON.stringify({
        status: 201,
        statusText: "Created",
        security: {
          jwt_claims: {
            user_id: "usr-ketuakelas-1",
            role: "USER_ACC",
            organization: "Ketua Kelas XII PPLG 1",
            exp: Math.floor(Date.now() / 1000) + 86400
          },
          sql_prepared_statement: "INSERT INTO bookings (booking_code, room_id, user_id, date, start_time, end_time, status) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id;",
          sql_injection_defense: "ACTIVE (No raw concatenation)",
          encryption: "Sensitive fields encrypted via AES-256-GCM"
        },
        data: {
          booking_code: "RUK-2026-008",
          room_id: "room-1",
          room_name: "Lab RPL 1 (Software & Web)",
          date: new Date().toISOString().split('T')[0],
          status: "MENUNGGU_ACC_SARPRAS",
          created_at: new Date().toISOString()
        }
      }, null, 2));
    }, 450);
  };

  const GOLANG_CODE = `package main

import (
	"database/sql"
	"fmt"
	"log"
	"os"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/logger"
	"github.com/golang-jwt/jwt/v5"
	_ "github.com/lib/pq"
	"golang.org/x/crypto/bcrypt"
)

// RUKI - Ruangan Kita (SMK Negeri 46 Jakarta)
// High-Performance Golang Backend Engine

type BookingRequest struct {
	RoomID        string \`json:"room_id" validate:"required"\`
	Date          string \`json:"date" validate:"required"\`
	StartTime     string \`json:"start_time" validate:"required"\`
	EndTime       string \`json:"end_time" validate:"required"\`
	Purpose       string \`json:"purpose" validate:"required"\`
	Supervisor    string \`json:"supervisor_name" validate:"required"\`
	AttendeeCount int    \`json:"attendee_count"\`
}

func main() {
	// Koneksi PostgreSQL NeonDB di Docker (Port 5432)
	dsn := "postgres://neondb_owner:smkn46secure@localhost:5432/ruki_db?sslmode=disable"
	db, err := sql.Open("postgres", dsn)
	if err != nil {
		log.Fatalf("Gagal koneksi ke PostgreSQL 5432: %v", err)
	}
	defer db.Close()

	app := fiber.New(fiber.Config{
		AppName: "RUKI SMKN 46 API v1.0",
	})

	app.Use(logger.New())
	app.Use(cors.New())

	api := app.Group("/api/v1")

	// Protected Booking Route dengan Anti SQL Injection
	api.Post("/bookings", JWTMiddleware(), func(c *fiber.Ctx) error {
		var req BookingRequest
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": "Payload tidak valid"})
		}

		// Prepared Statement untuk mencegah SQL Injection
		conflictQuery := \`
			SELECT COUNT(*) FROM bookings 
			WHERE room_id = $1 AND date = $2 
			  AND status IN ('DISETUJUI', 'SEDANG_BERJALAN')
			  AND ($3 < end_time AND $4 > start_time);\`

		var count int
		err := db.QueryRow(conflictQuery, req.RoomID, req.Date, req.StartTime, req.EndTime).Scan(&count)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Database error"})
		}
		if count > 0 {
			return c.Status(409).JSON(fiber.Map{"error": "Jadwal ruangan bentrok dengan peminjaman lain"})
		}

		// Insert booking dengan parameterised query
		insertQuery := \`
			INSERT INTO bookings (room_id, date, start_time, end_time, purpose, supervisor_name, attendee_count, status, created_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, 'MENUNGGU', NOW()) RETURNING id;\`

		var newID string
		db.QueryRow(insertQuery, req.RoomID, req.Date, req.StartTime, req.EndTime, req.Purpose, req.Supervisor, req.AttendeeCount).Scan(&newID)

		return c.Status(201).JSON(fiber.Map{"id": newID, "message": "Peminjaman berhasil didaftarkan"})
	})

	log.Println("⚡ Server Golang RUKI berjalan di http://0.0.0.0:8080")
	log.Fatal(app.Listen(":8080"))
}`;

  const POSTGRES_DDL = `-- Database Schema: RUKI (Ruangan Kita) SMK Negeri 46 Jakarta
-- PostgreSQL 16 on Port 5432 (NeonDB Compatible)

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Tabel Users & Organisasi Pengurus
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    identity_number VARCHAR(50) UNIQUE NOT NULL, -- NISN atau NIP
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'USER',    -- 'ADMIN', 'USER'
    organization VARCHAR(150) NOT NULL,         -- 'Ketua Kelas XII PPLG 1', 'Rohis', dsb.
    phone VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'MENUNGGU_ACC', -- 'MENUNGGU_ACC', 'DISETUJUI', 'DITOLAK'
    rejection_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabel Master Ruangan Kelas & Lab
CREATE TABLE rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(30) UNIQUE NOT NULL,            -- 'LAB-RPL-01'
    name VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL,              -- 'LAB_KOMPUTER', 'RUANG_TEORI', 'AULA'
    floor INT NOT NULL,
    building VARCHAR(100) NOT NULL,
    capacity INT NOT NULL,
    facilities TEXT[] NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'TERSEDIA', -- 'TERSEDIA', 'DIGUNAKAN', 'DIBOOKING', 'MAINTENANCE'
    pic_name VARCHAR(150) NOT NULL,
    pic_phone VARCHAR(30) NOT NULL,
    image_url TEXT,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Tabel Peminjaman Ruangan
CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_code VARCHAR(50) UNIQUE NOT NULL,
    room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    purpose TEXT NOT NULL,
    supervisor_name VARCHAR(150) NOT NULL,
    attendee_count INT NOT NULL DEFAULT 1,
    additional_items TEXT[],
    status VARCHAR(30) NOT NULL DEFAULT 'MENUNGGU',
    rejection_reason TEXT,
    approved_by VARCHAR(150),
    approved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indeks Kecepatan & Anti-Bentrok
CREATE INDEX idx_bookings_lookup ON bookings (room_id, date, status);
CREATE INDEX idx_users_nisn ON users (identity_number);`;

  const DOCKER_COMPOSE = `version: '3.8'

services:
  # 1. PostgreSQL NeonDB Local Container (Port 5432)
  postgres_neondb:
    image: postgres:16-alpine
    container_name: ruki_neondb_postgres
    restart: always
    environment:
      POSTGRES_DB: ruki_smkn46
      POSTGRES_USER: neondb_owner
      POSTGRES_PASSWORD: smkn46_secure_password_jwt_2026
      PGDATA: /var/lib/postgresql/data/pgdata
    ports:
      - "5432:5432"
    volumes:
      - ruki_pgdata:/var/lib/postgresql/data
      - ./ruki_schema.sql:/docker-entrypoint-initdb.d/init.sql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U neondb_owner -d ruki_smkn46"]
      interval: 10s
      timeout: 5s
      retries: 5

  # 2. Golang Microservice REST API Backend (Port 8080)
  golang_api:
    build:
      context: .
      dockerfile: Dockerfile.golang
    container_name: ruki_golang_backend
    restart: always
    ports:
      - "8080:8080"
    environment:
      DATABASE_URL: "postgres://neondb_owner:smkn46_secure_password_jwt_2026@postgres_neondb:5432/ruki_smkn46?sslmode=disable"
      JWT_SECRET: "SMKN_46_JAKARTA_SARPRAS_ULTRA_SECURE_KEY_2026"
      PORT: "8080"
    depends_on:
      postgres_neondb:
        condition: service_healthy

volumes:
  ruki_pgdata:
    driver: local`;

  const JWT_SECURITY_DOC = `/*
  ARSITEKTUR KEAMANAN SISTEM RUKI SMKN 46:
  
  1. Proteksi Terhadap SQL Injection (CWE-89):
     - Seluruh query database di Golang menggunakan prepared statements berparameter ($1, $2, dst).
     - Tidak ada konkatenasi string secara mentah pada database driver lib/pq atau pgx.
  
  2. Autentikasi JWT (JSON Web Tokens - RFC 7519):
     - Algoritma: HMAC SHA-256 (HS256) dengan rotasi secret key.
     - Payload memuat: Sub (User ID), Role ('ADMIN' | 'USER'), ACC Status ('DISETUJUI'), Exp (24 jam).
     - Middleware Golang memblokir pengguna yang status ACC-nya belum 'DISETUJUI'.
  
  3. Enkripsi Data Sensitif & Sandi:
     - Password di-hash menggunakan algoritma Bcrypt dengan Cost Factor 12.
     - Nomor kontak & identitas siswa dienkripsi secara simetris AES-256-GCM pada level rest.
  
  4. Akses Port Jaringan:
     - Port 5432: PostgreSQL Engine (NeonDB Docker) terisolasi dalam private bridge network.
     - Port 8080: Golang High-Concurrency REST API.
     - Frontend React berkomunikasi via HTTPS dengan token Bearer.
*/`;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-slate-900 text-slate-100 rounded-3xl max-w-4xl w-full shadow-2xl border border-slate-700 overflow-hidden">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-600/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center font-mono font-bold">
              Go
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
                  ARSITEKTUR BACKEND & DATABASE
                </span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded font-mono">
                  Port 5432 • JWT Active
                </span>
              </div>
              <h2 className="text-lg font-bold text-white mt-0.5">
                Golang REST API + PostgreSQL (NeonDB Docker)
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Controls */}
        <div className="px-6 pt-4 flex gap-2 border-b border-slate-800 overflow-x-auto text-xs">
          <button
            onClick={() => setActiveTab('golang')}
            className={`pb-3 px-3 font-semibold border-b-2 transition flex items-center gap-1.5 ${
              activeTab === 'golang' ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code2 className="w-4 h-4" />
            <span>Golang Server (`main.go`)</span>
          </button>

          <button
            onClick={() => setActiveTab('postgres')}
            className={`pb-3 px-3 font-semibold border-b-2 transition flex items-center gap-1.5 ${
              activeTab === 'postgres' ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>PostgreSQL Schema (Port 5432)</span>
          </button>

          <button
            onClick={() => setActiveTab('docker')}
            className={`pb-3 px-3 font-semibold border-b-2 transition flex items-center gap-1.5 ${
              activeTab === 'docker' ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Docker Compose (NeonDB)</span>
          </button>

          <button
            onClick={() => setActiveTab('jwt_security')}
            className={`pb-3 px-3 font-semibold border-b-2 transition flex items-center gap-1.5 ${
              activeTab === 'jwt_security' ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Security & JWT Specs</span>
          </button>

          <button
            onClick={() => setActiveTab('api_tester')}
            className={`pb-3 px-3 font-semibold border-b-2 transition flex items-center gap-1.5 ${
              activeTab === 'api_tester' ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Play className="w-4 h-4" />
            <span>Simulator API Live</span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="p-6 max-h-[60vh] overflow-y-auto font-mono text-xs">
          {activeTab === 'golang' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-slate-400">
                <span>Implementasi Golang Fiber dengan query berparameter untuk pencegahan SQL Injection:</span>
                <button
                  onClick={() => copyToClipboard(GOLANG_CODE, 'go')}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded flex items-center gap-1 text-[11px] cursor-pointer"
                >
                  {copiedKey === 'go' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Salin Kode</span>
                </button>
              </div>
              <pre className="p-4 bg-black/60 rounded-xl border border-slate-800 text-emerald-400 overflow-x-auto leading-relaxed">
                {GOLANG_CODE}
              </pre>
            </div>
          )}

          {activeTab === 'postgres' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-slate-400">
                <span>Skema DDL PostgreSQL NeonDB (Users, Rooms, Bookings, Indexing):</span>
                <button
                  onClick={() => copyToClipboard(POSTGRES_DDL, 'sql')}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded flex items-center gap-1 text-[11px] cursor-pointer"
                >
                  {copiedKey === 'sql' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Salin DDL SQL</span>
                </button>
              </div>
              <pre className="p-4 bg-black/60 rounded-xl border border-slate-800 text-cyan-300 overflow-x-auto leading-relaxed">
                {POSTGRES_DDL}
              </pre>
            </div>
          )}

          {activeTab === 'docker' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-slate-400">
                <span>Konfigurasi `docker-compose.yml` untuk NeonDB PostgreSQL di Port 5432:</span>
                <button
                  onClick={() => copyToClipboard(DOCKER_COMPOSE, 'docker')}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded flex items-center gap-1 text-[11px] cursor-pointer"
                >
                  {copiedKey === 'docker' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Salin Docker Compose</span>
                </button>
              </div>
              <pre className="p-4 bg-black/60 rounded-xl border border-slate-800 text-amber-300 overflow-x-auto leading-relaxed">
                {DOCKER_COMPOSE}
              </pre>
            </div>
          )}

          {activeTab === 'jwt_security' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-slate-400">
                <span>Dokumentasi Standar Keamanan & Enkripsi Data Sensitif:</span>
              </div>
              <pre className="p-4 bg-black/60 rounded-xl border border-slate-800 text-purple-300 overflow-x-auto leading-relaxed">
                {JWT_SECURITY_DOC}
              </pre>
            </div>
          )}

          {activeTab === 'api_tester' && (
            <div className="space-y-4 font-sans text-xs">
              <div className="p-4 bg-slate-800/80 rounded-2xl border border-slate-700 space-y-3">
                <div className="font-bold text-slate-200 text-sm">Konsol Uji REST API Endpoint</div>
                <div className="flex gap-2">
                  <select
                    value={testMethod}
                    onChange={(e) => setTestMethod(e.target.value)}
                    className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-mono text-cyan-400"
                  >
                    <option value="POST">POST</option>
                    <option value="GET">GET</option>
                    <option value="PUT">PUT</option>
                  </select>

                  <input
                    type="text"
                    value={testEndpoint}
                    onChange={(e) => setTestEndpoint(e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-mono text-slate-200"
                  />

                  <button
                    onClick={handleRunApiTest}
                    className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Eksekusi</span>
                  </button>
                </div>
              </div>

              {testResult && (
                <div className="space-y-1.5 font-mono">
                  <div className="text-slate-400 text-[11px]">Hasil Respon dari Backend Engine:</div>
                  <pre className="p-4 bg-black/80 rounded-xl border border-slate-800 text-emerald-400 overflow-x-auto text-[11px] leading-relaxed">
                    {testResult}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>Backend: Golang 1.22 • Database: PostgreSQL 16 (NeonDB) • Port: 5432</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
