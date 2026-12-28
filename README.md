# Portlink Kenya: Your Global Gear

Build a global import marketplace called "Portlink kenya" for Kenyan consumers to order electronics and motorbikes sourced from countries known for making them.

Core concept:

A modern, trustworthy platform where users search for electronics (smartphones, laptops, etc.) or motorbikes, see curated source countries per category, check availability, and book an order with a 40% deposit — free shipping — with the remaining balance due on delivery.

Public-facing pages:

Home — hero with search bar, category tiles (Electronics / Motorbikes), trust stats (orders completed, countries covered, avg rating)

Category pages — curated source country filter tiles (flag + name, chosen sensibly per category) + product grid

Search/Browse — search bar + filters (category, source country, price range, brand)

Product detail page — photos, price (toggle USD/KES), source country, delivery estimate (5–8 days, set per product), reviews section, "Book Now" button

Booking flow — price breakdown: 40% deposit due now (shipping free), 60% balance due on delivery. Confirmation screen after booking.

Order tracking — auto-countdown based on that product's delivery estimate; stages: Booked → Shipped → In Transit → Arriving

Cancellation — user can cancel/decline order any time within 3 days of booking, from their order page

Profile/Orders — booking history, order status, payment breakdown

Reviews — users can leave a rating + comment on delivered orders, shown on product pages

Admin panel (role-based access):

Owner/full admin:  as a diffrent panel from the site protected by harddcode paswword XCRY5 ,complete control — add/edit/delete products, set price, stock, photos, description, category, source country, delivery estimate (5–8 days), promos/discounts, manage staff accounts and permissions, override order tracking status

Staff accounts: same product control (price, stock, photos, description, category/country, promos/discounts) but no access to managing other staff accounts

Admin dashboard should show: recent orders, pending cancellations, product list with quick-edit

Auth: Email + password for both customers and admin/staff (separate login flow for admin panel)

Location: auto-detect user location on load, with manual override option

Currency: toggle between USD and KES throughout (product pages, booking, orders)

Design direction:

Modern, clean, and approachable — not luxury. Feel accessible to everyday middle-class buyers. Use Lovable's generated product imagery for realistic current-market smartphones and motorbikes. Friendly rounded UI, clear pricing breakdowns, visible trust signals (reviews, ratings).

Data note: Products should use  realistic content (names, prices, images live real-world data.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://portlink.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/379150b3-0289-4a30-8be0-b1eee58c0cf7).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
