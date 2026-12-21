import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';
import { AsyncLocalStorage } from 'node:async_hooks';
import { logDatabaseError } from './database-errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// DATA_DIR is set to /app/data in Docker (see Dockerfile ENV).
// When running locally without the env var, data lives next to server.js.
const dataDir = process.env.DATA_DIR || __dirname;
// SQLite and its WAL/SHM sidecars must inherit owner-only permissions.
if (process.platform !== 'win32') process.umask(0o077);
try {
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  if (process.platform !== 'win32' && dataDir !== __dirname) fs.chmodSync(dataDir, 0o700);
} catch (error) {
  throw new Error(`OrbitPage could not create DATA_DIR (${dataDir}): ${error.message}`);
}
const dbPath = join(dataDir, 'orbitpage.db');
const legacySourceDbPath = join(__dirname, 'lynx.db');
const legacyDataDirDbPath = join(dataDir, 'lynx.db');

if (process.platform !== 'win32') {
  for (const legacyPath of [legacySourceDbPath, legacyDataDirDbPath]) {
    for (const file of [legacyPath, `${legacyPath}-wal`, `${legacyPath}-shm`]) {
      if (fs.existsSync(file)) fs.chmodSync(file, 0o600);
    }
  }
}

// If the app is configured to use a separate persistent data directory,
// preserve any existing legacy database stored next to the server source.
if (dataDir !== __dirname && fs.existsSync(legacySourceDbPath) && !fs.existsSync(dbPath)) {
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.copyFileSync(legacySourceDbPath, dbPath);
    console.log('Copied legacy database from', legacySourceDbPath, 'to', dbPath);
  } catch (copyErr) {
    console.error('Failed to migrate legacy database to DATA_DIR:', copyErr);
  }
}

if (fs.existsSync(legacyDataDirDbPath) && !fs.existsSync(dbPath)) {
  try {
    fs.copyFileSync(legacyDataDirDbPath, dbPath);
    console.log('Copied legacy database from', legacyDataDirDbPath, 'to', dbPath);
  } catch (copyErr) {
    console.error('Failed to migrate legacy database name:', copyErr);
  }
}

if (process.platform !== 'win32') {
  for (const file of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]) {
    if (fs.existsSync(file)) fs.chmodSync(file, 0o600);
  }
}

// Create database connection with proper configuration for persistence
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE | sqlite3.OPEN_FULLMUTEX, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database at', dbPath);
    // Enable foreign keys and other PRAGMAs
    db.serialize(() => {
      db.run('PRAGMA journal_mode = WAL');
      db.run('PRAGMA synchronous = NORMAL');
      db.run('PRAGMA foreign_keys = ON');
    });
  }
});

// Initialize database tables
export const initializeDatabase = () => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Admin users table
      db.run(`
        CREATE TABLE IF NOT EXISTS admin_users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          salt TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Singleton installation settings. Existing installations remain valid
      // when no page_slug row exists; the Account page can add one after upgrade.
      db.run(`
        CREATE TABLE IF NOT EXISTS instance_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Public page data table
      db.run(`
        CREATE TABLE IF NOT EXISTS profile_data (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          bio TEXT,
          avatar TEXT,
          social_links TEXT,
          show_avatar BOOLEAN DEFAULT 1,
          name_font_size TEXT,
          bio_font_size TEXT,
          tab_title TEXT,
          meta_description TEXT,
          machine_readable_enabled BOOLEAN DEFAULT 0,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Ensure show_avatar column exists for existing databases (best-effort migration)
      db.run(`ALTER TABLE profile_data ADD COLUMN show_avatar BOOLEAN DEFAULT 1`, (err) => { /* ignore if exists */ });
  // Ensure per-profile font size columns exist (best-effort migration)
  db.run(`ALTER TABLE profile_data ADD COLUMN name_font_size TEXT`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE profile_data ADD COLUMN bio_font_size TEXT`, (err) => { /* ignore if exists */ });
      // Add profile meta columns
      db.run(`ALTER TABLE profile_data ADD COLUMN tab_title TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE profile_data ADD COLUMN meta_description TEXT`, (err) => { /* ignore if exists */ });
      // Footer and browser bar customization
      db.run(`ALTER TABLE profile_data ADD COLUMN footer_text TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE profile_data ADD COLUMN show_orbitpage_badge BOOLEAN DEFAULT 1`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE profile_data ADD COLUMN favicon TEXT`, (err) => { /* ignore if exists */ });
      // Analytics integrations
      db.run(`ALTER TABLE profile_data ADD COLUMN google_analytics_id TEXT`, (err) => { /* ignore if exists */ });
      // Legal policy links (configurable, not hardcoded — required for open-source deployments)
      db.run(`ALTER TABLE profile_data ADD COLUMN privacy_policy_url TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE profile_data ADD COLUMN cookie_policy_url TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE profile_data ADD COLUMN machine_readable_enabled BOOLEAN DEFAULT 0`, (err) => { /* ignore if exists */ });
      // Admin onboarding preference. Default enabled so new admin/customer sessions see the guided setup.
      db.run(`ALTER TABLE profile_data ADD COLUMN admin_onboarding_enabled BOOLEAN DEFAULT 1`, (err) => { /* ignore if exists */ });
      // Per-profile visual overrides. JSON keeps the schema extensible while old profiles inherit the active theme.
      db.run(`ALTER TABLE profile_data ADD COLUMN appearance TEXT`, (err) => { /* ignore if exists */ });

      // Role-based access control — default 'admin' keeps backward compatibility for the main admin user
      db.run(`ALTER TABLE admin_users ADD COLUMN role TEXT DEFAULT 'admin'`, (err) => { /* ignore if exists */ });
      // TOTP secrets are encrypted by the server. Recovery codes are stored as salted hashes.
      db.run(`ALTER TABLE admin_users ADD COLUMN totp_secret TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE admin_users ADD COLUMN totp_enabled BOOLEAN DEFAULT 0`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE admin_users ADD COLUMN totp_pending_expires_at TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE admin_users ADD COLUMN recovery_codes TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE admin_users ADD COLUMN auth_version INTEGER DEFAULT 0`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE admin_users ADD COLUMN session_id TEXT`, (err) => { /* ignore if exists */ });
      db.run(`UPDATE admin_users SET session_id = lower(hex(randomblob(32))) WHERE session_id IS NULL OR session_id = ''`, (err) => { if (err) reject(err); });
      // A username is reusable; a login identity must never be. Imported values
      // are also replaced so account restores cannot resurrect old sessions.
      db.run(`CREATE TRIGGER IF NOT EXISTS admin_users_new_session_identity
        AFTER INSERT ON admin_users BEGIN
          UPDATE admin_users SET session_id = lower(hex(randomblob(32))) WHERE id = NEW.id;
        END`, (err) => { if (err) reject(err); });

      // Links table
      db.run(`
        CREATE TABLE IF NOT EXISTS links (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          description TEXT,
          url TEXT,
          icon TEXT,
          type TEXT DEFAULT 'link',
          text_items TEXT,
          sort_order INTEGER DEFAULT 0,
          is_active BOOLEAN DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);
      // Ensure columns for link customization exist (best-effort migrations)
      db.run(`ALTER TABLE links ADD COLUMN background_color TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE links ADD COLUMN text_color TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE links ADD COLUMN surface_effect TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE links ADD COLUMN size TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE links ADD COLUMN icon_size INTEGER`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE links ADD COLUMN icon_type TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE links ADD COLUMN content TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE links ADD COLUMN hide_url BOOLEAN DEFAULT 0`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE links ADD COLUMN show_copy_button BOOLEAN DEFAULT 0`, (err) => { /* ignore if exists */ });
  // Add columns for per-link typography and alignment
  db.run(`ALTER TABLE links ADD COLUMN title_font_family TEXT`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE links ADD COLUMN description_font_family TEXT`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE links ADD COLUMN text_alignment TEXT`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE links ADD COLUMN title_font_size TEXT`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE links ADD COLUMN description_font_size TEXT`, (err) => { /* ignore if exists */ });
  // Click analytics
  db.run(`ALTER TABLE links ADD COLUMN click_count INTEGER DEFAULT 0`, (err) => { /* ignore if exists */ });
  // Link scheduler
  db.run(`ALTER TABLE links ADD COLUMN start_date TEXT`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE links ADD COLUMN end_date TEXT`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE links ADD COLUMN status TEXT DEFAULT 'live'`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE links ADD COLUMN start_time TEXT`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE links ADD COLUMN end_time TEXT`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE links ADD COLUMN timezone TEXT`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE links ADD COLUMN campaign_name TEXT`, (err) => { /* ignore if exists */ });
  // Smart CTA metadata and dedicated analytics
  db.run(`ALTER TABLE links ADD COLUMN cta_action TEXT`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE links ADD COLUMN cta_click_count INTEGER DEFAULT 0`, (err) => { /* ignore if exists */ });
  // Cover / header image
  db.run(`ALTER TABLE links ADD COLUMN cover_image TEXT`, (err) => { /* ignore if exists */ });
  db.run(`ALTER TABLE links ADD COLUMN cover_image_alt TEXT`, (err) => { /* ignore if exists */ });
  // Keep an actionable card visible while disabling its destination.
  db.run(`ALTER TABLE links ADD COLUMN availability TEXT DEFAULT 'available'`, (err) => { /* ignore if exists */ });

      // Cookie consent configuration table
      // mode: 'disabled' | 'hardcoded' | 'builder'
      // enabled: whether the active mode is live (1=yes, 0=no)
      // full_config: JSON blob with { hardcoded: {...}, builder: {...} }
      db.run(`
        CREATE TABLE IF NOT EXISTS cookie_consent_config (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          mode TEXT NOT NULL DEFAULT 'disabled',
          enabled INTEGER NOT NULL DEFAULT 0,
          full_config TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) console.error('Error creating cookie_consent_config table:', err);
      });

      // Public crawler/discovery text files such as robots.txt, llms.txt, humans.txt, security.txt, and ai.txt.
      db.run(`
        CREATE TABLE IF NOT EXISTS text_files (
          file_key TEXT PRIMARY KEY,
          file_path TEXT,
          is_custom INTEGER NOT NULL DEFAULT 0,
          content TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) console.error('Error creating text_files table:', err);
      });
      db.run(`ALTER TABLE text_files ADD COLUMN file_path TEXT`, (err) => { /* ignore if exists */ });
      db.run(`ALTER TABLE text_files ADD COLUMN is_custom INTEGER NOT NULL DEFAULT 0`, (err) => { /* ignore if exists */ });
      db.run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_text_files_custom_path ON text_files(file_path) WHERE is_custom = 1`, (err) => {
        if (err) console.error('Error indexing custom text files:', err);
      });

      db.run(`
        CREATE TABLE IF NOT EXISTS machine_readable_metrics (
          day TEXT NOT NULL,
          format TEXT NOT NULL CHECK (format IN ('markdown', 'llms')),
          path TEXT NOT NULL,
          request_count INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (day, format, path)
        )
      `, (err) => {
        if (err) console.error('Error creating machine-readable metrics table:', err);
      });

      // Privacy-conscious first-party analytics for the self-hosted dashboard.
      // Raw IP addresses and user-agent strings are intentionally not retained.
      db.run(`
        CREATE TABLE IF NOT EXISTS analytics_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          event TEXT NOT NULL CHECK (event IN ('view', 'click')),
          visitor_id TEXT,
          link_id TEXT,
          source TEXT,
          device TEXT,
          path TEXT,
          utm_source TEXT,
          utm_medium TEXT,
          utm_campaign TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) console.error('Error creating analytics events table:', err);
      });
      db.run(`CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at ON analytics_events(created_at)`, (err) => {
        if (err) console.error('Error indexing analytics events:', err);
      });
      for (const definition of ['session_id TEXT', 'duration_seconds INTEGER NOT NULL DEFAULT 0', 'country TEXT']) {
        db.run(`ALTER TABLE analytics_events ADD COLUMN ${definition}`, err => {
          if (err && !err.message.includes('duplicate column')) logDatabaseError('Analytics migration failed', err);
        });
      }
      db.run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_analytics_session ON analytics_events(session_id) WHERE session_id IS NOT NULL`, err => {
        if (err) logDatabaseError('Analytics session index failed', err);
      });
      db.run(`
        CREATE TRIGGER IF NOT EXISTS cleanup_analytics_events
        AFTER INSERT ON analytics_events
        BEGIN
          DELETE FROM analytics_events WHERE created_at < datetime('now', '-62 days');
        END
      `, (err) => {
        if (err) console.error('Error creating analytics retention policy:', err);
      });
      db.run(`
        CREATE TRIGGER IF NOT EXISTS limit_custom_text_files
        BEFORE INSERT ON text_files
        WHEN NEW.is_custom = 1 AND (SELECT COUNT(*) FROM text_files WHERE is_custom = 1) >= 20
        BEGIN
          SELECT RAISE(ABORT, 'custom text file limit exceeded');
        END
      `, (err) => {
        if (err) console.error('Error creating custom text file limit:', err);
      });

      // Sitemap generation state. The XML is derived from current public data so
      // it remains valid when the instance hostname or reverse-proxy path changes.
      db.run(`
        CREATE TABLE IF NOT EXISTS sitemap_config (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          generated_at TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) console.error('Error creating sitemap_config table:', err);
      });

      db.run(`
        CREATE TABLE IF NOT EXISTS menu_config (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          full_config TEXT NOT NULL,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) console.error('Error creating menu_config table:', err);
      });

      db.run(`
        CREATE TABLE IF NOT EXISTS subpages_config (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          full_config TEXT NOT NULL,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) console.error('Error creating subpages_config table:', err);
      });

      db.run(`
        CREATE TABLE IF NOT EXISTS campaign_links (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          full_config TEXT NOT NULL DEFAULT '[]',
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) console.error('Error creating campaign_links table:', err);
      });

      // Theme configuration table
      db.run(`
        CREATE TABLE IF NOT EXISTS theme_config (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          primary_color TEXT DEFAULT '#007bff',
          background_color TEXT DEFAULT '#ffffff',
          text_color TEXT DEFAULT '#000000',
          button_style TEXT DEFAULT 'rounded',
          full_config TEXT,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) {
          reject(err);
        } else {
          // Add full_config column if it doesn't exist (for existing databases)
          db.run(`
            ALTER TABLE theme_config ADD COLUMN full_config TEXT
          `, (alterErr) => {
            // Ignore error if column already exists
          });
          
          // Insert default theme if none exists
          db.get('SELECT COUNT(*) as count FROM theme_config', (err, row) => {
            if (!err && row.count === 0) {
              db.run(`
                INSERT INTO theme_config (primary_color, background_color, text_color, button_style)
                VALUES ('#007bff', '#ffffff', '#000000', 'rounded')
              `);
            }
          });
        }
      });

      // Provider credentials are kept out of application backups. Only an
      // authenticated administrator can write this singleton row, and the API
      // key itself is encrypted before it reaches SQLite.
      db.run(`
        CREATE TABLE IF NOT EXISTS ai_settings (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          provider TEXT NOT NULL DEFAULT 'openai',
          encrypted_api_key TEXT,
          key_last_four TEXT,
          model TEXT NOT NULL,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // AI proposals are short-lived, single-use and bound to the editor that
      // created them. The raw confirmation token is never persisted.
      db.run(`
        CREATE TABLE IF NOT EXISTS ai_page_previews (
          token_hash TEXT PRIMARY KEY,
          username TEXT NOT NULL,
          expected_revision INTEGER NOT NULL,
          changes TEXT NOT NULL,
          summary TEXT NOT NULL,
          operation_summaries TEXT NOT NULL,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          used_at TEXT,
          committed_revision INTEGER
        )
      `);
      db.run(`CREATE INDEX IF NOT EXISTS idx_ai_page_previews_expiry ON ai_page_previews(expires_at)`);

      // Every persisted profile, block or theme mutation advances this revision,
      // including edits made outside the AI. It gives proposal confirmation a
      // deterministic conflict boundary instead of relying on timestamps.
      db.run(`
        CREATE TABLE IF NOT EXISTS page_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          revision INTEGER NOT NULL DEFAULT 0,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);
      db.run(`INSERT OR IGNORE INTO page_state (id, revision) VALUES (1, 0)`);
      db.run(`
        CREATE TABLE IF NOT EXISTS page_versions (
          revision INTEGER PRIMARY KEY,
          snapshot TEXT NOT NULL,
          size_bytes INTEGER NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      db.run(`CREATE INDEX IF NOT EXISTS idx_page_versions_created_at ON page_versions(created_at DESC)`);
      db.run(`CREATE TABLE IF NOT EXISTS account_sign_ins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        method TEXT NOT NULL,
        device TEXT NOT NULL
      )`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_account_sign_ins_user ON account_sign_ins(user_id, id DESC)`);
      // Small, append-only account activity records survive revision pruning.
      // They contain action metadata only; request bodies and secrets are never stored.
      db.run(`CREATE TABLE IF NOT EXISTS audit_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at TEXT NOT NULL,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        description TEXT NOT NULL
      )`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_audit_events_created_at ON audit_events(created_at DESC, id DESC)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_audit_events_actor_created_at ON audit_events(actor, created_at DESC)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_audit_events_action_created_at ON audit_events(action, created_at DESC)`);
      db.run(`CREATE TABLE IF NOT EXISTS newsletter_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        host TEXT NOT NULL, port INTEGER NOT NULL, username TEXT NOT NULL,
        password_enc TEXT NOT NULL, from_name TEXT NOT NULL, from_email TEXT NOT NULL,
        reply_to TEXT, sender_type TEXT NOT NULL DEFAULT 'business', footer_text TEXT NOT NULL DEFAULT '',
        sender_address TEXT NOT NULL DEFAULT '', privacy_policy_url TEXT NOT NULL DEFAULT '',
        terms_url TEXT NOT NULL DEFAULT '', verified_at TEXT, public_origin TEXT NOT NULL, updated_at TEXT NOT NULL
      )`);
      db.run(`ALTER TABLE newsletter_settings ADD COLUMN sender_type TEXT NOT NULL DEFAULT 'business'`, () => {});
      db.run(`ALTER TABLE newsletter_settings ADD COLUMN footer_text TEXT NOT NULL DEFAULT ''`, () => {});
      db.run(`ALTER TABLE newsletter_settings ADD COLUMN sender_address TEXT NOT NULL DEFAULT ''`, () => {});
      db.run(`ALTER TABLE newsletter_settings ADD COLUMN privacy_policy_url TEXT NOT NULL DEFAULT ''`, () => {});
      db.run(`ALTER TABLE newsletter_settings ADD COLUMN terms_url TEXT NOT NULL DEFAULT ''`, () => {});
      db.run(`CREATE TABLE IF NOT EXISTS newsletter_subscribers (
        id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT, status TEXT NOT NULL,
        source TEXT NOT NULL, consent_at TEXT, confirmed_at TEXT, unsubscribed_at TEXT,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      )`);
      for (const definition of ['tracking_requested INTEGER NOT NULL DEFAULT 0', 'tracking_consent_id TEXT', 'tracking_consent_at TEXT', 'tracking_consent_version TEXT', 'tracking_consent_source TEXT', 'tracking_consent_policy_url TEXT', 'tracking_revoked_at TEXT']) {
        db.run(`ALTER TABLE newsletter_subscribers ADD COLUMN ${definition}`, () => {});
      }
      db.run(`CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_status ON newsletter_subscribers(status, id)`);
      db.run('CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_added ON newsletter_subscribers(created_at DESC, email)');
      db.run(`CREATE TABLE IF NOT EXISTS newsletter_campaigns (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, subject TEXT NOT NULL, preheader TEXT NOT NULL,
        content TEXT NOT NULL, status TEXT NOT NULL, scheduled_for TEXT, sent_at TEXT,
        target_count INTEGER NOT NULL DEFAULT 0, stats TEXT NOT NULL, last_error TEXT,
        dispatch_cursor TEXT, next_run_at TEXT, lease_until TEXT,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      )`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_newsletter_campaigns_due ON newsletter_campaigns(status, next_run_at)`);
      db.run('CREATE INDEX IF NOT EXISTS idx_newsletter_campaigns_updated ON newsletter_campaigns(updated_at DESC, id)');
      db.run(`CREATE TABLE IF NOT EXISTS newsletter_deliveries (
        id TEXT PRIMARY KEY, campaign_id TEXT NOT NULL, subscriber_id TEXT NOT NULL,
        email TEXT NOT NULL, status TEXT NOT NULL, provider_message_id TEXT, error TEXT,
        opened_at TEXT, clicked_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
        UNIQUE(campaign_id, subscriber_id),
        FOREIGN KEY(campaign_id) REFERENCES newsletter_campaigns(id) ON DELETE CASCADE
      )`);
      db.run('ALTER TABLE newsletter_deliveries ADD COLUMN tracking_consent_at TEXT', () => {});
      db.run('ALTER TABLE newsletter_deliveries ADD COLUMN tracking_consent_id TEXT', () => {});
      db.run('CREATE INDEX IF NOT EXISTS idx_newsletter_deliveries_created ON newsletter_deliveries(created_at)');
      db.run(`CREATE TABLE IF NOT EXISTS personal_api_tokens (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        name TEXT NOT NULL,
        token_prefix TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        scopes TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT NOT NULL,
        expires_at TEXT,
        last_used_at TEXT,
        revoked_at TEXT,
        FOREIGN KEY(username) REFERENCES admin_users(username) ON DELETE CASCADE
      )`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_personal_api_tokens_owner ON personal_api_tokens(username, status)`);
      for (const table of ['profile_data', 'links', 'theme_config', 'menu_config', 'subpages_config', 'campaign_links', 'cookie_consent_config', 'text_files', 'sitemap_config']) {
        for (const action of ['INSERT', 'UPDATE', 'DELETE']) {
          const triggerName = `advance_page_revision_${table}_${action.toLowerCase()}`;
          db.run(`
            CREATE TRIGGER IF NOT EXISTS ${triggerName}
            AFTER ${action} ON ${table}
            BEGIN
              UPDATE page_state
              SET revision = revision + 1, updated_at = CURRENT_TIMESTAMP
              WHERE id = 1;
            END
          `);
        }
      }

      // Shop records are immutable snapshots where needed; provider credentials stay encrypted.
      db.run(`CREATE TABLE IF NOT EXISTS shop_settings (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL)`);
      db.run(`CREATE TABLE IF NOT EXISTS shop_products (id TEXT PRIMARY KEY, data TEXT NOT NULL)`);
      db.run(`CREATE TABLE IF NOT EXISTS shop_files (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, data TEXT NOT NULL)`);
      db.run(`CREATE TABLE IF NOT EXISTS shop_uploads (id TEXT PRIMARY KEY, data TEXT NOT NULL)`);
      db.run(`CREATE TABLE IF NOT EXISTS shop_orders (id TEXT PRIMARY KEY, customer_id TEXT, session_id TEXT UNIQUE, payment_intent_id TEXT, data TEXT NOT NULL)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_shop_orders_customer ON shop_orders(customer_id)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_shop_orders_payment ON shop_orders(payment_intent_id)`);
      db.run(`CREATE TABLE IF NOT EXISTS shop_customers (id TEXT PRIMARY KEY, data TEXT NOT NULL)`);
      db.run(`CREATE TABLE IF NOT EXISTS shop_bookings (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, data TEXT NOT NULL)`);
      db.run(`CREATE TABLE IF NOT EXISTS shop_events (id TEXT PRIMARY KEY, status TEXT NOT NULL, lease_until INTEGER NOT NULL DEFAULT 0)`);
      db.run(`CREATE TABLE IF NOT EXISTS shop_emails (id TEXT PRIMARY KEY, order_id TEXT, data TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0, next_run INTEGER NOT NULL DEFAULT 0, lease_until INTEGER NOT NULL DEFAULT 0)`);

      // This is the final schema statement queued by serialize(), so resolving
      // here guarantees that the AI tables and revision triggers are available.
      db.run(`DELETE FROM ai_page_previews WHERE expires_at <= datetime('now')`, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  });
};

// Database query helpers with better error handling
const transactionStorage = new AsyncLocalStorage();
export const dbGet = (sql, params = []) => {
  const transaction = transactionStorage.getStore();
  if (transaction) return transaction.get(sql, params);
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        logDatabaseError('read');
        return reject(err);
      }
      resolve(row);
    });
  });
};

export const dbAll = (sql, params = []) => {
  const transaction = transactionStorage.getStore();
  if (transaction) return transaction.all(sql, params);
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        logDatabaseError('query');
        return reject(err);
      }
      resolve(rows);
    });
  });
};

export const dbRun = (sql, params = []) => {
  const transaction = transactionStorage.getStore();
  if (transaction) return transaction.run(sql, params);
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) {
        logDatabaseError('write');
        return reject(err);
      }
      resolve(this);
    });
  });
};

// Transaction helper
export const withTransaction = (callback, options) =>
  withImmediateTransaction((transaction) => transactionStorage.run(transaction, callback), options);

// AI confirmation needs a transaction on its own SQLite connection. BEGIN
// IMMEDIATE prevents ordinary writes on the shared connection from interleaving
// between the revision check and the final page update.
// SQLite has one writer. Serializing connection acquisition also avoids busy
// waits exhausting libuv's worker pool before an active COMMIT can execute.
let transactionQueue = Promise.resolve();
export const withImmediateTransaction = (callback, options) => {
  const operation = transactionQueue.then(() => runImmediateTransaction(callback, options));
  transactionQueue = operation.catch(() => undefined);
  return operation;
};
const runImmediateTransaction = async (callback, { foreignKeys = true } = {}) => {
  const transactionDb = new sqlite3.Database(
    dbPath,
    sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE | sqlite3.OPEN_FULLMUTEX
  );
  const run = (sql, params = []) => new Promise((resolve, reject) => {
    transactionDb.run(sql, params, function(error) {
      if (error) reject(error);
      else resolve(this);
    });
  });
  const get = (sql, params = []) => new Promise((resolve, reject) => {
    transactionDb.get(sql, params, (error, row) => {
      if (error) reject(error);
      else resolve(row);
    });
  });
  const all = (sql, params = []) => new Promise((resolve, reject) => {
    transactionDb.all(sql, params, (error, rows) => {
      if (error) reject(error);
      else resolve(rows);
    });
  });
  const close = () => new Promise((resolve) => transactionDb.close(() => resolve()));

  try {
    await run(`PRAGMA foreign_keys = ${foreignKeys ? 'ON' : 'OFF'}`);
    await run('PRAGMA busy_timeout = 10000');
    await run('BEGIN IMMEDIATE');
    const result = await callback({ run, get, all });
    await run('COMMIT');
    return result;
  } catch (error) {
    await run('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    await close();
  }
};

export default db;
