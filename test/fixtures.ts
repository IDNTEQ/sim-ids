/**
 * A small hand-made numbering table for the tests: only the rows the tests
 * need, enough to exercise every branch of the MNC-length and country-code
 * logic. It is not a dataset and is not shipped (the package has `files: ["dist"]`).
 *
 * MCC 405 is mixed-length (2-digit 405-84 and 3-digit 405-011 / 405-840),
 * MCC 310 and 302 are 3-digit only, the others 2-digit only. 405-840 and
 * 404-65 carry a supplement source, 404-65 also the network the ITU list had.
 */
import { createNumberingData } from "../src/tables.js";

export const data = createNumberingData({
  asOf: "2026-12-01",
  sources: [{ id: "regulator", name: "Example regulator", url: "https://regulator.example/allocations" }],
  mcc: [
    { mcc: "001", country: "Test network", iso: "" },
    { mcc: "234", country: "United Kingdom", iso: "GB" },
    { mcc: "262", country: "Germany", iso: "DE" },
    { mcc: "302", country: "Canada", iso: "CA" },
    { mcc: "310", country: "United States", iso: "US" },
    { mcc: "404", country: "India", iso: "IN" },
    { mcc: "405", country: "India", iso: "IN" },
    { mcc: "724", country: "Brazil", iso: "BR" },
  ],
  mnc: [
    { mcc: "001", mnc: "01", network: "Test network" },
    { mcc: "234", mnc: "15", network: "Vodafone" },
    { mcc: "262", mnc: "01", network: "Telekom Deutschland" },
    { mcc: "302", mnc: "720", network: "Rogers Communications" },
    { mcc: "310", mnc: "150", network: "AT&T Mobility" },
    { mcc: "310", mnc: "260", network: "T-Mobile USA" },
    { mcc: "404", mnc: "10", network: "Bharti Airtel, Delhi" },
    { mcc: "404", mnc: "65", network: "BSNL, Mumbai", source: "regulator", itu: "Dishnet Wireless Ltd, UP (East)" },
    { mcc: "405", mnc: "011", network: "Reliance, Kerala" },
    { mcc: "405", mnc: "84", network: "Aircell, Gujarat" },
    { mcc: "405", mnc: "840", network: "Reliance Jio", source: "regulator" },
    { mcc: "724", mnc: "05", network: "Claro" },
  ],
  codes: [
    { code: "1", country: "United States, Canada and other NANP countries" },
    { code: "7", country: "Russia / Kazakhstan" },
    { code: "30", country: "Greece" },
    { code: "31", country: "Netherlands" },
    { code: "44", country: "United Kingdom" },
    { code: "49", country: "Germany" },
    { code: "55", country: "Brazil" },
    { code: "94", country: "Sri Lanka" },
    { code: "233", country: "Ghana" },
    { code: "256", country: "Uganda" },
    { code: "359", country: "Bulgaria" },
    { code: "381", country: "Serbia" },
    { code: "385", country: "Croatia" },
    { code: "852", country: "Hong Kong, China" },
    { code: "880", country: "Bangladesh" },
    { code: "882", country: "International Networks" },
    { code: "966", country: "Saudi Arabia" },
  ],
});
