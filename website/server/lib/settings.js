export function settings(db) {
  return Object.fromEntries(db.all("SELECT * FROM setting WHERE key IN ('deliveryFee','freeDeliveryFrom','announcement')")
    .map(({ key, value }) => [key, JSON.parse(value)]))
}

export function saveSettings(db, values) {
  for (const [key, value] of Object.entries(values)) {
    db.run('INSERT INTO setting(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      key, JSON.stringify(value))
  }
}
