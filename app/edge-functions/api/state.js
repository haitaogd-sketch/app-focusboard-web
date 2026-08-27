// 云端状态同步 API（Edge Function + Blob 存储）
// GET  /api/state?r=房间码  → 返回 {v, tasks} 或 {v, data}
// POST /api/state?r=房间码  → 写入对应结构
//
// 使用 EdgeOne Pages Blob 存储：无需控制台开通，免费 1GB
// 读取用强一致模式，保证写完立刻读到最新值（跨设备同步关键）
//
// 通用房间设计：
//   - room focus1 沿用老格式 {v, tasks}（历史数据无缝保留）
//   - room inbox / day 等使用新格式 {v, data}（data 为任意可序列化 JSON）

import { getStore } from "@edgeone/pages-blob";

const HEADERS = {
  "content-type": "application/json; charset=UTF-8",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store",
};

const MAX_DATA_BYTES = 100 * 1024; // data 字段序列化上限 100KB

function err(msg, status) {
  return new Response(JSON.stringify({ error: msg }), { status, headers: HEADERS });
}

// 校验并规整写入体：支持 {v, tasks} 与 {v, data} 两种格式
function sanitize(body) {
  if (!body || typeof body.v !== "number" || !isFinite(body.v)) {
    return null;
  }
  const v = Math.floor(body.v);

  if (Array.isArray(body.tasks)) {
    const tasks = body.tasks.slice(0, 20).map((t) => ({
      id: String(t && t.id).slice(0, 40),
      text: String(t && t.text).slice(0, 100),
      done: !!(t && t.done),
    }));
    return { v, tasks };
  }

  if (body.data !== undefined && body.data !== null) {
    const s = JSON.stringify(body.data);
    if (!s || s.length > MAX_DATA_BYTES) {
      return null;
    }
    return { v, data: body.data };
  }

  return null;
}

export default async function onRequest(context) {
  const request = context.request;
  const url = new URL(request.url);
  const room = (url.searchParams.get("r") || "focus1").toLowerCase();

  if (!/^[a-z0-9_]{1,32}$/.test(room)) {
    return err("bad-room", 400);
  }

  const store = getStore("focus-board");
  const key = "room_" + room;

  if (request.method === "GET") {
    const state = await store.get(key, { type: "json", consistency: "strong" });
    return new Response(JSON.stringify(state || { v: 0 }), { headers: HEADERS });
  }

  if (request.method === "POST") {
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return err("bad-json", 400);
    }
    const state = sanitize(body);
    if (!state) {
      return err("bad-state", 400);
    }
    await store.setJSON(key, state);
    return new Response(JSON.stringify({ ok: true, v: state.v }), { headers: HEADERS });
  }

  return err("method-not-allowed", 405);
}
