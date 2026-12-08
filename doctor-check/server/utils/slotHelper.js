/**
 * Utility functions for flexible OPD scheduling, slot generation, and delay calculations.
 */

// Parse "HH:mm" (24-hr) or "hh:mm am/pm" into minutes from midnight
export const timeStrToMinutes = (timeStr) => {
  if (!timeStr || typeof timeStr !== 'string') return 0
  const clean = timeStr.trim().toLowerCase()

  // Case 1: 12-hour "9:30 am", "02:00 pm"
  const match12 = clean.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/)
  if (match12) {
    let hours = parseInt(match12[1], 10)
    const mins = parseInt(match12[2], 10)
    const modifier = match12[3]
    if (modifier === 'pm' && hours < 12) hours += 12
    if (modifier === 'am' && hours === 12) hours = 0
    return hours * 60 + mins
  }

  // Case 2: 24-hour "09:30", "14:15"
  const match24 = clean.match(/^(\d{1,2}):(\d{2})$/)
  if (match24) {
    const hours = parseInt(match24[1], 10)
    const mins = parseInt(match24[2], 10)
    return hours * 60 + mins
  }

  return 0
}

// Convert minutes from midnight into 12-hour slot format: "9:00 am", "11:30 am", "2:15 pm"
export const minutesToSlotStr = (totalMinutes) => {
  const normMinutes = ((totalMinutes % 1440) + 1440) % 1440
  let hours = Math.floor(normMinutes / 60)
  const mins = normMinutes % 60
  const modifier = hours >= 12 ? 'pm' : 'am'

  let displayHours = hours % 12
  if (displayHours === 0) displayHours = 12

  const displayMins = String(mins).padStart(2, '0')
  return `${displayHours}:${displayMins} ${modifier}`
}

/**
 * Generate slots array between startTime and endTime with step slotDuration,
 * automatically skipping any slot overlapping with [breakStart, breakEnd).
 */
export const generateSlotsFromSchedule = ({
  startTime = '09:00',
  endTime = '14:00',
  slotDuration = 15,
  breakStart = '11:30',
  breakEnd = '12:00',
  maxPatientsPerDay,
}) => {
  const startMins = timeStrToMinutes(startTime)
  const endMins = timeStrToMinutes(endTime)
  const step = Math.max(parseInt(slotDuration, 10) || 15, 5)

  const breakStartMins = breakStart ? timeStrToMinutes(breakStart) : -1
  const breakEndMins = breakEnd ? timeStrToMinutes(breakEnd) : -1

  const slots = []
  let current = startMins

  while (current + step <= endMins) {
    const slotEnd = current + step

    // Check if current slot overlaps with break interval
    const inBreak =
      breakStartMins >= 0 &&
      breakEndMins > breakStartMins &&
      !(slotEnd <= breakStartMins || current >= breakEndMins)

    if (!inBreak) {
      slots.push(minutesToSlotStr(current))
    }

    current += step

    if (maxPatientsPerDay && slots.length >= maxPatientsPerDay) {
      break
    }
  }

  return slots
}

/**
 * Calculates estimated delayed consultation time for a slot.
 * e.g., slot "10:00 am" delayed by 25 mins => "10:25 am"
 */
export const calculateEstimatedSlot = (originalSlot, delayMinutes = 0) => {
  if (!originalSlot || !delayMinutes) return originalSlot
  const originalMins = timeStrToMinutes(originalSlot)
  return minutesToSlotStr(originalMins + delayMinutes)
}

