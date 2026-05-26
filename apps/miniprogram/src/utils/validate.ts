export const isPhone = (value: string): boolean => {
  return /^1[3-9]\d{9}$/.test(value)
}

export const isCode = (value: string): boolean => {
  return /^\d{6}$/.test(value)
}

export const isNotEmpty = (value: string): boolean => {
  return value.trim().length > 0
}
