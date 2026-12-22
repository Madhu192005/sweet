export async function api(path, { token, method = 'GET', body, signal } = {}) {
  let response
  try {
    response = await fetch('/api/' + path, {
      method, signal, cache: 'no-store',
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: 'Bearer ' + token }),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Unable to connect. Check your connection and try again.')
  }
  if (response.status === 204) return
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    const error = new Error(data?.error || 'Unable to complete the request. Please try again.')
    error.status = response.status
    throw error
  }
  return data
}
