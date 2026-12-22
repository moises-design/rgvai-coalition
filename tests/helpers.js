export function mockRes() {
  const res = {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
  }
  return res
}

export function mockReq({ method = 'POST', body, headers = {}, query = {} } = {}) {
  return { method, body, headers, query, socket: { remoteAddress: '127.0.0.1' } }
}
