# Reading scanned documents

## Choice
Set with `OCR_PROVIDER` (server only). Empty means fields are typed by hand, which always remains available.

| Provider | Variables | Sends documents outside? |
|---|---|---|
| `tesseract` | none (needs the program on the server; not on Vercel) | No |
| `azure` | `AZURE_DI_ENDPOINT`, `AZURE_DI_KEY`, `OCR_EXTERNAL_APPROVED=true` | Yes |
| `google` | `GOOGLE_DOCAI_PROCESSOR`, `GOOGLE_SERVICE_ACCOUNT_JSON`, `OCR_EXTERNAL_APPROVED=true` | Yes |
| `http` | `OCR_ENDPOINT`, `OCR_API_KEY`, `OCR_EXTERNAL_APPROVED=true` | Yes |

The Azure and Google adapters are tested only against stand-in responses. **No hosted reading service has been
called.** The local reader has been tested on printed fictional sheets; on a small, low-resolution table it lost
some figures, so every row must be compared with the scan.

## Prices and languages (checked 28 December 2026; confirm on the provider's page before deciding)
| | Azure Document Intelligence | Google Document AI (Enterprise OCR) |
|---|---|---|
| Model the adapter calls | `prebuilt-layout` (returns tables) | the processor you create |
| Price | Layout about USD 10 per 1,000 pages (third-party summaries, **not** confirmed on Microsoft's price page) | USD 1.50 per 1,000 pages after a free 1,000 (Google's price page; whether the free amount renews monthly is not stated) |
| Free tier | F0: 500 pages a month, first 2 pages of each file only (third-party summaries) | see above |
| English, Hindi, Telugu print | Telugu is listed for the Vision Read service; **not verified** for the layout model | Hindi and Telugu are listed for Document AI OCR |
| Telugu or Hindi handwriting | Not verified; do not rely on it | Not verified; do not rely on it |
| Indian processing | The region of the resource you create (choose Central or South India if offered) | `asia-south1` (Mumbai) |
| Retention | Results deleted within 24 hours (Microsoft documentation); the adapter also asks for deletion | Not verified |
| Tables | Yes | Not confirmed; recovery tables may need the Form Parser at a higher price |

## Setup (only after the Society approves the data terms and the cost)
**Azure**
1. In the Azure portal create a *Document Intelligence* resource in an Indian region. Start on F0 with fictional pages.
2. Copy the endpoint and one key from *Keys and Endpoint*.
3. In Vercel → Project → Settings → Environment Variables (**Preview only**, marked sensitive) add `OCR_PROVIDER=azure`,
   `AZURE_DI_ENDPOINT`, `AZURE_DI_KEY`, `OCR_EXTERNAL_APPROVED=true`. Redeploy the Preview.

**Google**
1. In a Google Cloud project with billing, enable the *Document AI API* and create an *Enterprise Document OCR*
   processor in `asia-south1`.
2. Create a service account with only the *Document AI API User* role and a JSON key.
3. Add (Preview only, sensitive) `OCR_PROVIDER=google`,
   `GOOGLE_DOCAI_PROCESSOR=projects/<project>/locations/asia-south1/processors/<id>`,
   `GOOGLE_SERVICE_ACCOUNT_JSON`, `OCR_EXTERNAL_APPROVED=true`. Redeploy the Preview.

**Verify** with a fictional form and a fictional recovery sheet on the Preview: upload, read, compare every figure with
the scan, and record the number of wrong figures. Do not paste keys into chat or commit them.

## Privacy
Reading with a hosted service sends the whole page, including names, numbers, photographs and signatures, to that
company. Until the Society approves in writing which documents may be sent, leave `OCR_EXTERNAL_APPROVED` unset and
send only fictional pages. Typing by hand and the on-server reader send nothing outside.

## Recommendation
Run the same 20 fictional or redacted forms through both and count wrong figures. Try Azure first for its table output
and documented deletion; try Google if Telugu or Hindi forms read poorly or table pricing is too high.

## Safeguards already in place
Files are checked by signature and size, stored privately and fingerprinted. Text read from a document is data only.
Nothing is posted, sanctioned or approved by reading: a person reviews, and a second officer approves.
Uploads pass structural checks, and a ClamAV scan when `CLAMAV_HOST` is configured; refused files are quarantined.
**Not in place:** a configured virus scanner on any hosted environment (see CONFIGURATION_GUIDE.md).
