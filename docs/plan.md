# Plan

## The user and the problem

An HR Manager looks after the pay of 10,000 people in several countries, and does two things most:

1. **Keep records right:** find a person quickly, then add, correct or remove them.
2. **Answer questions about pay:** what do we pay in India, what does a QA Engineer earn there, and who is paid very
   differently from others with the same job?

## What follows from that

| Question | Choice |
|---|---|
| Is the average enough? | No. One very high salary moves it a lot, so we also show the median. |
| What will HR ask after a pay change? | When and why. So every change is kept, with a reason. |
| What if two people edit the same record? | The second save is refused. Silently losing a salary change would be the worst bug here. |
| How does HR add 500 people? | With a CSV file, handled in the background. |

## Left out on purpose

Sign-in and roles (the brief describes one user), payslips, tax and bonuses. Kubernetes is a possible later step.

## The order of work

Each part was built, tested and pushed before the next one.

1. Express API, PostgreSQL tables and migrations
2. One container with Node.js and PostgreSQL, and a Makefile for the repeated tasks
3. Seed data, and seeding only on a fresh start
4. Employee API, then the insights API
5. The screens, then the salary history
6. A production mode in the same image
7. API tests and browser tests with Playwright
8. Cache, then the queue with imports
9. Many containers with external data stores
10. Faster lists with indexes, a public link, documents and video
