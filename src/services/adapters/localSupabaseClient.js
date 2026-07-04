class MockSupabaseQueryBuilder {
  constructor(table) {
    this.table = table;
    this.action = 'select'; // select, insert, update, delete
    this.selectCols = '*';
    this.insertData = null;
    this.updateData = null;
    this.conditions = [];
    this.orderCol = null;
    this.orderAsc = true;
    this.limitCount = null;
    this.singleRow = false;
  }

  select(cols = '*') { 
    if (this.action !== 'insert' && this.action !== 'update' && this.action !== 'delete') {
      this.action = 'select'; 
    }
    this.selectCols = cols; 
    return this; 
  }
  insert(data) { this.action = 'insert'; this.insertData = Array.isArray(data) ? data : [data]; return this; }
  upsert(data, options) { this.action = 'upsert'; this.insertData = Array.isArray(data) ? data : [data]; return this; }
  update(data) { this.action = 'update'; this.updateData = data; return this; }
  delete() { this.action = 'delete'; return this; }

  eq(col, val) { this.conditions.push({ col, op: '=', val }); return this; }
  neq(col, val) { this.conditions.push({ col, op: '!=', val }); return this; }
  gte(col, val) { this.conditions.push({ col, op: '>=', val }); return this; }
  lte(col, val) { this.conditions.push({ col, op: '<=', val }); return this; }
  in(col, arr) { this.conditions.push({ col, op: 'IN', val: arr }); return this; }
  match(obj) {
    for (const [k, v] of Object.entries(obj)) {
      this.conditions.push({ col: k, op: '=', val: v });
    }
    return this;
  }

  order(col, { ascending = true } = {}) { this.orderCol = col; this.orderAsc = ascending; return this; }
  limit(n) { this.limitCount = n; return this; }
  single() { this.singleRow = true; this.limitCount = 1; return this; }
  maybeSingle() { this.singleRow = true; this.limitCount = 1; return this; }

  async execute() {
    let query = '';
    let params = [];

    if (this.action === 'select') {
      // 🚀 HARDCODED MOCK DATA FOR AUTH/DEMO ACCOUNT 🚀
      if (this.table === 'profiles') {
        return { data: { id: 'mock-user-id', name: 'Demo User', roles: ['admin'] }, error: null };
      }
      if (this.table === 'joint_store_sellers') {
        return { data: { store_id: 'demo-store-123' }, error: null };
      }

      // Mocking joins like '*, order_items(*)' by just returning * for now
      // The frontend might break if it expects nested objects.
      query = `SELECT * FROM ${this.table}`;
    } else if (this.action === 'insert' || this.action === 'upsert') {
      const keys = Object.keys(this.insertData[0]);
      
      // Basic mock implementation of upsert for local SQLite
      // Note: REPLACE works if there are UNIQUE constraints, otherwise it just inserts.
      // For 'settings' table specifically without unique constraints, it might duplicate, but it works for mock purposes.
      const command = this.action === 'upsert' ? 'REPLACE' : 'INSERT';
      query = `${command} INTO ${this.table} (${keys.join(', ')}) VALUES `;
      const placeholders = this.insertData.map(row => {
        const rowVals = keys.map(k => {
          let val = row[k];
          if (typeof val === 'object' && val !== null) val = JSON.stringify(val);
          if (typeof val === 'boolean') val = String(val);
          if (val === undefined) val = null;
          params.push(val);
          return '?';
        });
        return `(${rowVals.join(', ')})`;
      });
      query += placeholders.join(', ');
    } else if (this.action === 'update') {
      const keys = Object.keys(this.updateData);
      query = `UPDATE ${this.table} SET `;
      const setClauses = keys.map(k => {
        let val = this.updateData[k];
        if (typeof val === 'object' && val !== null) val = JSON.stringify(val);
        if (typeof val === 'boolean') val = String(val);
        if (val === undefined) val = null;
        params.push(val);
        return `${k} = ?`;
      });
      query += setClauses.join(', ');
    } else if (this.action === 'delete') {
      query = `DELETE FROM ${this.table}`;
    }

    if (this.conditions.length > 0) {
      const whereClauses = this.conditions.map(c => {
        if (c.op === 'IN') {
          const inPlaceholders = c.val.map(v => {
            if (typeof v === 'boolean') v = String(v);
            params.push(v);
            return '?';
          }).join(', ');
          return `${c.col} IN (${inPlaceholders})`;
        } else {
          let v = c.val;
          if (typeof v === 'boolean') v = String(v);
          params.push(v);
          return `${c.col} ${c.op} ?`;
        }
      });
      query += ` WHERE ${whereClauses.join(' AND ')}`;
    }

    if (this.action === 'select' && this.orderCol) {
      query += ` ORDER BY ${this.orderCol} ${this.orderAsc ? 'ASC' : 'DESC'}`;
    }

    if (this.action === 'select' && this.limitCount) {
      query += ` LIMIT ${this.limitCount}`;
    }

    try {
      const response = await fetch('http://localhost:3001/api/sql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, params })
      });
      const resData = await response.json();
      
      if (resData.error) throw new Error(resData.error.message);

      let resultData = resData.data;

      // Handle returning inserted/updated rows since SQLite run() only returns { changes, lastInsertRowid }
      if (this.action === 'insert' || this.action === 'update' || this.action === 'upsert') {
        // Need to fetch the affected rows. Since we might not know the exact ID easily without another query,
        // we'll do a basic fetch based on conditions if it was an update, or just return the insertData if insert.
        if (this.action === 'insert' || this.action === 'upsert') {
           resultData = this.insertData.length === 1 ? this.insertData[0] : this.insertData;
        } else if (this.action === 'update' && this.conditions.length > 0) {
           const idCond = this.conditions.find(c => c.col === 'id');
           if (idCond) {
             const getRes = await fetch('http://localhost:3001/api/sql', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: `SELECT * FROM ${this.table} WHERE id = ?`, params: [idCond.val] })
             });
             const getResData = await getRes.json();
             resultData = getResData.data[0];
           } else {
             resultData = this.updateData;
           }
        }
      }

      if (this.action === 'select' && this.singleRow && Array.isArray(resultData)) {
        resultData = resultData.length > 0 ? resultData[0] : null;
      }

      // Convert stored stringified JSON back to objects where needed (basic heuristic)
      if (Array.isArray(resultData)) {
        resultData = resultData.map(row => {
          for (let k in row) {
             if (typeof row[k] === 'string' && (row[k].startsWith('[') || row[k].startsWith('{'))) {
               try { row[k] = JSON.parse(row[k]); } catch(e) {}
             }
          }
          return row;
        });
      } else if (resultData && typeof resultData === 'object') {
          for (let k in resultData) {
             if (typeof resultData[k] === 'string' && (resultData[k].startsWith('[') || resultData[k].startsWith('{'))) {
               try { resultData[k] = JSON.parse(resultData[k]); } catch(e) {}
             }
          }
      }

      return { data: resultData, error: null };

    } catch (err) {
      console.error("MockSupabase execute error:", err);
      return { data: null, error: err };
    }
  }

  // To allow await supabase.from().select()
  then(onFulfilled, onRejected) {
    return this.execute().then(onFulfilled, onRejected);
  }
}

export const supabase = {
  from: (table) => new MockSupabaseQueryBuilder(table),
  functions: {
    invoke: async (name, options) => {
      // Mock Edge Function for image uploads
      if (name === 'get-r2-upload-url') {
         return { data: { signedUrl: 'mock_url', publicUrl: 'mock_public_url.png' }, error: null };
      }
      return { data: null, error: null };
    }
  },
  storage: {
    from: (bucket) => ({
      remove: async (paths) => ({ data: true, error: null })
    })
  },
  auth: {
    getSession: async () => ({
      data: {
        session: {
          user: { id: 'mock-user-id', email: 'test@local.com' },
          access_token: 'mock-token'
        }
      },
      error: null
    }),
    onAuthStateChange: (callback) => {
      // Mock auth state change listener
      return { data: { subscription: { unsubscribe: () => {} } } };
    },
    signInWithPassword: async (credentials) => ({ data: { user: { id: 'mock-user-id' } }, error: null }),
    signOut: async () => ({ error: null })
  },
  channel: () => ({
    on: () => ({
      subscribe: () => ({})
    }),
    unsubscribe: () => {}
  }),
  removeChannel: () => {}
};
