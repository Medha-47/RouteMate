# Problem and design

## Users
Students and staff travelling from campus to an airport or railway station.

## Why WhatsApp groups fail
- Posts get buried, so people with similar timings miss each other.
- Riders cancel late and nobody fills the seat.
- Costs are split by hand, which causes disputes.
- It is hard to verify who you are travelling with.

## Core flow
Sign in → Post → Join → Cancel → New split

| Step | User does | System does |
|---|---|---|
| Sign in | Uses college account | Checks the email domain |
| Post | Enters destination, time, seats, fare | Lists the trip |
| Join | Picks a matching trip | Books a seat, shows each share |
| Cancel | Leaves the trip | Reopens the seat |
| New split | Views the trip | Shows the updated share |

Example: a ₹900 cab is ₹300 each for 3 riders. If one cancels, it is ₹450 each for 2.