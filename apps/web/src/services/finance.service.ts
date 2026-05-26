import request from './request';

export function getCharges(params?: any) {
  return request.get('/finance/charges', { params }).then(res => res.data);
}

export function getCharge(id: string) {
  return request.get(`/finance/charges/${id}`).then(res => res.data);
}

export function createCharge(data: any) {
  return request.post('/finance/charges', data).then(res => res.data);
}

export function updateCharge(id: string, data: any) {
  return request.put(`/finance/charges/${id}`, data).then(res => res.data);
}

export function deleteCharge(id: string) {
  return request.delete(`/finance/charges/${id}`).then(res => res.data);
}

export function approveCharge(id: string) {
  return request.post(`/finance/charges/${id}/approve`).then(res => res.data);
}

export function rejectCharge(id: string, reason: string) {
  return request.post(`/finance/charges/${id}/reject`, { reason }).then(res => res.data);
}

export function getReceivables(params?: any) {
  return request.get('/finance/receivables', { params }).then(res => res.data);
}

export function getReceivable(id: string) {
  return request.get(`/finance/receivables/${id}`).then(res => res.data);
}

export function receivePayment(id: string, data: { amount: number; description?: string }) {
  return request.post(`/finance/receivables/${id}/receive`, data).then(res => res.data);
}

export function getPayables(params?: any) {
  return request.get('/finance/payables', { params }).then(res => res.data);
}

export function getPayable(id: string) {
  return request.get(`/finance/payables/${id}`).then(res => res.data);
}

export function makePayment(id: string, data: { amount: number; description?: string }) {
  return request.post(`/finance/payables/${id}/pay`, data).then(res => res.data);
}

export function getTransactions(params?: any) {
  return request.get('/finance/transactions', { params }).then(res => res.data);
}

export function getTransaction(id: string) {
  return request.get(`/finance/transactions/${id}`).then(res => res.data);
}
