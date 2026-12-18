import { pool } from '../db/pool.js';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'commuter' | 'admin';
  createdAt: string;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: 'commuter' | 'admin';
  created_at: Date;
}

function mapUser(row: UserRow): UserRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at.toISOString(),
  };
}

export const authRepository = {
  async findByEmail(email: string): Promise<UserRecord | null> {
    const res = await pool.query<UserRow>('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  },

  async findById(id: string): Promise<Omit<UserRecord, 'passwordHash'> | null> {
    const res = await pool.query<Omit<UserRow, 'password_hash'>>(
      'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
      [id]
    );
    if (!res.rows[0]) return null;
    return {
      id: res.rows[0].id,
      name: res.rows[0].name,
      email: res.rows[0].email,
      role: res.rows[0].role,
      createdAt: res.rows[0].created_at.toISOString(),
    };
  },

  async createUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    role?: 'commuter' | 'admin';
  }): Promise<Omit<UserRecord, 'passwordHash'>> {
    const res = await pool.query<Omit<UserRow, 'password_hash'>>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at`,
      [input.name, input.email.toLowerCase(), input.passwordHash, input.role ?? 'commuter']
    );
    return {
      id: res.rows[0].id,
      name: res.rows[0].name,
      email: res.rows[0].email,
      role: res.rows[0].role,
      createdAt: res.rows[0].created_at.toISOString(),
    };
  },
};
