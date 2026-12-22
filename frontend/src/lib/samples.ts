/**
 * Built-in sample legal texts (sent as real File objects to the FastAPI backend
 * so every summary, keyword, similarity score, and retrieved passage is computed
 * by scikit-learn — never mocked).
 *
 * Form-feed (\f) characters simulate multi-page breaks for testing page references.
 */

export const SAMPLE_RENTAL_A = `RESIDENTIAL RENTAL AGREEMENT

1. Parties and Property
This agreement is made on 1 November 2026 between Mr. Arun Kumar (the "Landlord") and Ms. Priya Raman (the "Tenant") for the residential flat located at 14, Race Course Road, Coimbatore.

2. Term and Monthly Rent
The tenancy runs for eleven (11) months from 1 November 2026. The Tenant shall pay monthly rent of Rs. 18,000 on or before the 5th day of each calendar month. Late payment attracts interest at three percent (3%) per month on the overdue balance.

3. Security Deposit
The Tenant has paid an interest-free security deposit of Rs. 90,000. The Landlord may deduct amounts considered necessary for damages before refund, and shall refund the remaining balance within 60 days of vacating the premises.
\f4. Rent Revision and Renewal
Upon renewal, the Landlord may revise and increase the monthly rent by up to fifteen percent (15%) at his sole discretion. Any renewal requires written amendment signed by both parties.

5. Termination and Lock-In Period
The Landlord may terminate this agreement at any time by giving seven (7) days written notice. The Tenant may terminate only after completing a lock-in period of six (6) months by giving three (3) months written notice, failing which the security deposit stands forfeited.

6. Confidentiality and Liability
The Tenant shall maintain confidentiality regarding building security access codes and landlord personal records. Neither party excludes liability for willful misconduct or gross negligence. The Tenant bears liability for preventable structural damage caused during occupancy.
\f7. Dispute Resolution and Governing Law
This agreement is governed by the laws of India. Any dispute arising out of termination, breach, or refund of the security deposit shall be subject to the exclusive jurisdiction of the courts at Coimbatore.

8. Indemnity and Assignment
The Tenant shall indemnify the Landlord against third-party claims arising from unauthorized subletting. Assignment of this tenancy is strictly prohibited without prior written consent. If any provision is held invalid, severability applies so remaining clauses remain enforceable.`;

export const SAMPLE_RENTAL_B = `COMMERCIAL OFFICE LEASE AGREEMENT

1. Parties and Premises
This lease agreement is executed on 15 November 2026 between Apex Estates Pvt. Ltd. (the "Landlord") and NovaTech Solutions LLP (the "Tenant") for office unit 4B, Avinashi Road, Coimbatore.

2. Lease Term and Rent Payment
The lease runs for thirty-six (36) months with a mandatory lock-in period of twelve (12) months. Monthly rent is Rs. 65,000 payable on or before the 5th day of each month. Overdue payment accrues interest at two percent (2%) per month.

3. Security Deposit
The Tenant deposits Rs. 3,90,000 as an interest-free security deposit. Deductions for verified damages beyond normal wear and tear may be made, and the balance shall be refunded within 45 days of vacating.
\f4. Escalation and Renewal
Rent escalates by seven percent (7%) annually on renewal. Both parties may negotiate an amendment in writing thirty days before term expiry.

5. Termination and Breach Notice
Either party may terminate this agreement after the lock-in period by serving three (3) months written notice. Early termination by the Tenant during the lock-in period triggers forfeiture of the security deposit. Material breach not cured within 15 days entitles the non-breaching party to immediate termination and remedies.

6. Confidentiality, Liability, and Intellectual Property
Both parties agree to strict confidentiality regarding proprietary pricing, trade secrets, and building systems. Liability for indirect damages is excluded except for breach of confidentiality or willful misconduct. Each party retains all rights in its intellectual property.
\f7. Indemnification and Force Majeure
The Tenant shall indemnify the Landlord for claims resulting from business operations inside the leased premises. Neither party incurs liability for delayed obligations caused by force majeure events such as floods or government orders.

8. Arbitration and Governing Law
This agreement is governed by the laws of India. Any unresolved dispute shall first be referred to binding arbitration in Coimbatore, subject to the jurisdiction of Coimbatore courts for interim relief.`;

export function createSampleFile(name: string, content: string): File {
  return new File([content], name, { type: "text/plain" });
}
