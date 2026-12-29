# Project overview

VeilStream lets an employer pay salaries as a per-second stream where the rate and amounts are encrypted on chain.

Hackathon: BNB Privacy Hackathon, Zama "Confidential Onchain Finance" track. Deadline 15 Jan 2027, 23:59 UTC.
Submission: public codebase, live web app, BSC testnet deployment, 3-minute video, X thread or article, HackQuest form.
Judged on: use case, confidentiality design, end-to-end function, user experience, mainnet readiness.

## Users
- Employer: funds cUSDC, approves the payroll contract, creates, pauses and resumes streams.
- Employee: views their pay privately and claims it.
- Auditor: decrypts figures through a delegation that expires and can be revoked. Cannot move money.

## Flows
1. Employer setup: mint test USDC, approve, wrap to cUSDCMock, setOperator(payroll, expiry).
2. Create stream: enter monthly salary -> convert to per-second units -> encrypt in browser -> staticCall -> send.
3. Payslip: employee signs a permit, decrypts rate/banked/total, sees a live estimate.
4. Claim: employee claims; decrypts total claimed to confirm.
5. Pause/resume: employer. Earned pay stays claimable.
6. Audit: employer or employee delegates decryption to an auditor with an expiry; revoke any time.

## Version 1
All six flows, one token (cUSDCMock), one deployed contract.

## Out of scope
Mainnet, other tokens, batch payroll, editing a rate (pause and create a new stream), backend, database, login, hidden addresses, notifications.

## What stays private (show this in the app and video)
| Private (encrypted) | Public |
|---|---|
| Salary rate, banked pay, total claimed, cUSDC balances and transfer amounts | Employer and employee addresses, stream existence, timestamps, pause state, the fact a claim happened |

The amount an employer wraps from USDC is public. Wrap a lump sum covering many people.
