/**
 * Upstash Redis HTTP 客户端（JavaScript 版，同步阻塞风格不可行，改为 Promise/async）
 * 每个账户对应一个独立实例。
 *
 * 用法:
 *   const client = new RedisClient("zaijiajianzhi");
 *   const val = await client.get("key");
 */
class RedisClient {
  static ACCOUNTS = {
    zaijiajianzhi: [
      "https://finer-goshawk-139561.upstash.io",
      "gQAAAAAAAiEpAAIgcDE3Yzc5M2EzNWE3ZDM0MmYzYjhmYTJhNTQ5NGVjOWE2Ng",
    ],
    leidafujinren: [
      "https://measured-iguana-132558.upstash.io",
      "gQAAAAAAAgXOAAIgcDFiMzc4MDZiMzlhMzk0NDg0YjVmZjdiYmVkZjIyOWJhZA",
    ],
    websirtewebdavencrypt: [
      "https://warm-satyr-147169.upstash.io",
      "gQAAAAAAAj7hAAIgcDJiYWQ5ZmRjNTlmMjk0MGU0OTc4MWY0YTVlM2VjMTUzNw",
    ],
    hiddenyao: [
      "https://warm-satyr-147169.upstash.io",
      "gQAAAAAAAj7hAAIgcDJiYWQ5ZmRjNTlmMjk0MGU0OTc4MWY0YTVlM2VjMTUzNw",
    ],
  };

  constructor(account) {
    if (!RedisClient.ACCOUNTS[account]) {
      throw new Error(`未知账户: ${account}`);
    }
    const [url, token] = RedisClient.ACCOUNTS[account];
    this.redisUrl = url;
    this.redisToken = token;
  }

  // ============================================================
  // 核心请求方法
  // ============================================================

  async _redisSync(cmd) {
    try {
      const resp = await fetch(`${this.redisUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.redisToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([cmd]),
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      const first = data[0];
      if (first.error != null) return null;
      return first.result;
    } catch (e) {
      return null;
    }
  }

  async _redisString(cmd) {
    const result = await this._redisSync(cmd);
    return result === null || result === undefined ? null : String(result);
  }

  async _redisLong(cmd) {
    const result = await this._redisSync(cmd);
    if (result === null || result === undefined) return null;
    const n = Number(result);
    return Number.isNaN(n) ? null : n;
  }

  async _redisList(cmd) {
    const result = await this._redisSync(cmd);
    if (!Array.isArray(result)) return [];
    return result.map((item) => (item === null || item === undefined ? null : String(item)));
  }

  // ============================================================
  // String 命令
  // ============================================================

  async set(key, value, ttl = null) {
    if (ttl === null) {
      return this._redisString(["SET", key, value]);
    }
    return this._redisString(["SET", key, value, "EX", ttl]);
  }

  async get(key) {
    return this._redisString(["GET", key]);
  }

  async getDel(key) {
    return this._redisString(["GETDEL", key]);
  }

  async delete(key) {
    return this._redisLong(["DEL", key]);
  }

  async exists(key) {
    return this._redisLong(["EXISTS", key]);
  }

  async keys(pattern) {
    return this._redisList(["KEYS", pattern]);
  }

  async expire(key, seconds) {
    return this._redisLong(["EXPIRE", key, seconds]);
  }

  async ttl(key) {
    return this._redisLong(["TTL", key]);
  }

  async incr(key) {
    return this._redisLong(["INCR", key]);
  }

  async decr(key) {
    return this._redisLong(["DECR", key]);
  }

  // ============================================================
  // Bytes 命令（Base64 编码存储）
  // ============================================================

  async setBytes(key, value, ttl = null) {
    if (value === null || value === undefined) return false;
    // 假设 value 是 Uint8Array / ArrayBuffer / 字符串
    let bytes;
    if (typeof value === "string") {
      bytes = new TextEncoder().encode(value);
    } else if (value instanceof Uint8Array) {
      bytes = value;
    } else if (value instanceof ArrayBuffer) {
      bytes = new Uint8Array(value);
    } else {
      throw new TypeError("value 必须是 string / Uint8Array / ArrayBuffer");
    }
    // 转 base64
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const encoded = btoa(binary);
    if (ttl === null) {
      return (await this._redisString(["SET", key, encoded])) === "OK";
    }
    return (await this._redisString(["SET", key, encoded, "EX", ttl])) === "OK";
  }

  async getBytes(key) {
    const encoded = await this._redisString(["GET", key]);
    if (encoded === null) return null;
    try {
      const binary = atob(encoded);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes;
    } catch (e) {
      return null;
    }
  }

  // ============================================================
  // List 命令
  // ============================================================

  async lpush(key, ...values) {
    return this._redisLong(["LPUSH", key, ...values]);
  }

  async rpush(key, ...values) {
    return this._redisLong(["RPUSH", key, ...values]);
  }

  async lpop(key) {
    return this._redisString(["LPOP", key]);
  }

  async rpop(key) {
    return this._redisString(["RPOP", key]);
  }

  async lrange(key, start, stop) {
    return this._redisList(["LRANGE", key, start, stop]);
  }

  async llen(key) {
    return this._redisLong(["LLEN", key]);
  }

  async lindex(key, index) {
    return this._redisString(["LINDEX", key, index]);
  }

  async lset(key, index, value) {
    return this._redisString(["LSET", key, index, value]);
  }

  async lrem(key, count, value) {
    return this._redisLong(["LREM", key, count, value]);
  }

  // ============================================================
  // Hash 命令
  // ============================================================

  async hset(key, field, value) {
    return this._redisLong(["HSET", key, field, value]);
  }

  async hmset(key, obj) {
    const args = ["HSET", key];
    for (const [k, v] of Object.entries(obj)) {
      args.push(k, v);
    }
    return this._redisLong(args);
  }

  async hget(key, field) {
    return this._redisString(["HGET", key, field]);
  }

  /** 返回数组，格式为 [field1, value1, field2, value2, ...] */
  async hgetall(key) {
    return this._redisList(["HGETALL", key]);
  }

  async hkeys(key) {
    return this._redisList(["HKEYS", key]);
  }

  async hvals(key) {
    return this._redisList(["HVALS", key]);
  }

  async hexists(key, field) {
    return this._redisLong(["HEXISTS", key, field]);
  }

  async hdel(key, ...fields) {
    return this._redisLong(["HDEL", key, ...fields]);
  }

  async hlen(key) {
    return this._redisLong(["HLEN", key]);
  }

  async hincrby(key, field, increment) {
    return this._redisLong(["HINCRBY", key, field, increment]);
  }
}

// 示例（可在 Chrome 控制台运行）：
// (async () => {
//   const aa = new RedisClient("websirtewebdavencrypt");
//   console.log(await aa.get("counter:visitors"));
//   console.log(await aa.get("counter:downloads"));
// })();

// 如需全局使用：
// window.RedisClient = RedisClient;