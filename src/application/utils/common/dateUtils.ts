export const getWorkingDaysBetween = (
  startDate: Date,
  endDate: Date,
): number => {
  let count = 0
  let current = new Date(startDate)

  while (current <= new Date(endDate)) {
    const dayOfWeek = current.getDay() // 0=Sunday, 1=Monday, ..., 6=Saturday
    if (dayOfWeek !== 6 && dayOfWeek !== 0) {
      // Exclude Friday (5) & Saturday (6)
      count++
    }
    current.setDate(current.getDate() + 1)
  }

  return count
}
