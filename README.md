# Everyday Rentals by EKT 🪑

Rental business tracker for chairs, tables and covers. Sage & cream design based on the Everyday Rentals by EKT logo. Works on phones and laptops.

- **Home:** daily motivation and Bible verse, the next event with its prep list, one To-do list (payments to collect, reminders, deposits to return, stock, backups), the month at a glance, capital recovered, the next 7 days and stock today.
- **Prep list:** what to load for a day, every stop with address and balance to collect, tick boxes, and a copy-for-helper message.
- **Receipts:** printable receipt per booking (with a PAID stamp), or copy the text.
- **Stock:** items count as out from delivery until the pickup/return date; disposable covers count down as they're used; damage marked on a booking updates Inventory.
- **Packages:** Kids Set (1 × 4ft table + 6 bunny chairs, any colours) and Soft Opening Package.
- **Deposits & damage:** refundable security deposit (not in the total) and damage charges (added to the total).
- **Monthly report:** in Money; print or save as PDF.
- **Delivery areas:** pick an area to fill in the delivery fee (edit areas in Settings).
- **Expense receipt photos:** kept on the device that took them (not in the backup file).
- **Bookings:** search and filter (Upcoming, Unpaid, Needs date, Inquiries, Past, Cancelled). Tap ＋ for a new booking. The total, balance and payment status work themselves out, and it warns you if there aren't enough chairs or tables for that date.
- **Calendar:** month view; tap a day to see its bookings and how many items are still free.
- **Money:** Summary (income per item, payment status), Income (every payment), Expenses (add / edit).
- **Quick quote:** type the quantities and get the total, a stock check for the date, and a ready-to-copy quotation message. **Make booking** turns the quote into a booking.
- **Clients:** everyone who has booked, with repeat-client badges, total paid, what's still due, and **Book again** (details filled in).
- **More:** Quick quote, Clients, Inventory, Prices & packages, Message templates (auto-filled replies to copy into Messenger), Operations rules, Settings, Backup.

## Data & sync
Everything is saved on the device. **More → Sync phone ↔ laptop** (or the cloud button in the header) connects a device with a GitHub key; bookings, payments, expenses, prices and stock then sync through the **private** repo `everyday-rentals-data`. The key is kept only on that device and is never in this code. Each record carries a last-changed time, deletions are remembered, and the newest change wins. Receipt photos stay on the device that took them.

**More → Backup** still makes a file copy.

`local-seed.json` holds the bookings imported from the Google Sheet (client names and phone numbers). It is loaded only on first open, and **it must never be uploaded**; `.gitignore` keeps it out of git.

## Run locally
`python3 serve.py` → http://localhost:3013
