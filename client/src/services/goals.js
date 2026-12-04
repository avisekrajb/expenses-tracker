import api from "./api";

export const list = () => api.get("/goals").then((r) => r.data);
export const create = (body) => api.post("/goals", body).then((r) => r.data);
export const update = (id, body) => api.put(`/goals/${id}`, body).then((r) => r.data);
export const remove = (id) => api.delete(`/goals/${id}`).then((r) => r.data);
