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

## What is known about the two services (checked 28 December 2026; confirm again before deciding)
| | Azure Document Intelligence | Google Document AI |
|---|---|---|
| Indian processing | In the region of the resource you create | `asia-south1` (Mumbai), with limited single-region support |
| Retention | Documents states input and results are deleted within 24 hours; the adapter also asks for deletion | Not verified |
| Tables | Layout model returns tables | Not confirmed from the page read |
| Telugu | Listed for the Vision Read service; not verified for the layout model or handwriting | Not verified |
| Price | Not verified | Enterprise OCR listed at USD 1.50 per 1,000 pages after a free 1,000 |

Sources: learn.microsoft.com (Document Intelligence data privacy), docs.cloud.google.com/document-ai/docs/regions.

## Recommendation
Before choosing, run the same 20 fictional or redacted Society forms (printed and handwritten English, Telugu and
Hindi, plus recovery tables) through both, and count wrong figures. Start with Azure, for its table output and
documented deletion. This needs the Society's approval of the provider's data terms and of any cost.

## Safeguards already in place
Files are checked by signature and size, stored privately and fingerprinted. Text read from a document is data only.
Nothing is posted, sanctioned or approved by reading: a person reviews, and a second officer approves.
**Not in place:** malware scanning of uploads. Choose a scanning service before accepting files from the public at scale.
