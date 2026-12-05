# @idnteq/sim-ids

Parse, validate and build SIM and mobile identifiers. TypeScript, no dependencies, ESM with type definitions, for Node 20+ and browsers.

| Identifier | Parse | Validate | Build |
|---|---|---|---|
| **ICCID** (ITU-T E.118) | MII, country code, issuer/account, Luhn check digit; printed or raw EF_ICCID | `isValidIccid` | `generateIccid`, `iccidToEfBcd` |
| **IMSI** (ITU-T E.212, 3GPP TS 23.003) | MCC, both 2- and 3-digit MNC splits, MSIN; printed or raw EF_IMSI | `isValidImsi` | `encodeEfImsi` |
| **EID** (GSMA SGP.29) | MII, country, EUM, MOD 97-10 check digits | `isValidEid` | `buildEid`, `eidCheckDigits` |
| **IMEI / IMEISV** (3GPP TS 23.003) | TAC, SNR, check digit or SVN | `isValidImei` | `buildImei`, `imeiToImeisv`, `imeisvToImei` |
| **MSISDN** (E.164) | country code, national number | `isValidMsisdn` | |
| **eSIM activation code** (GSMA SGP.22) | all seven fields, with checks | | `buildActivationCode` |
| **Swapped-nibble BCD** (ETSI TS 102 221, 3GPP TS 31.102) | `bcdSwapToDigits` | | `digitsToBcdSwap` |

`detectIdentifier()` tells which of ICCID, IMSI, EID or activation code a pasted string is and parses it.

Parsers do not throw on a wrong check digit or an odd length: they return the fields with `warnings` and `notes`. They throw only on input that cannot be read (letters in a digit string, broken BCD).

Size: the whole package is about 7 kB minified and gzipped. Importing a single parser costs 1 to 2 kB.

## Install

    npm install @idnteq/sim-ids

## Usage

### ICCID

```js
import { parseIccid, isValidIccid, iccidToEfBcd, efBcdToIccid, generateIccid } from '@idnteq/sim-ids';

isValidIccid('8955010012832773428'); // => true

// The card stores the ICCID in EF_ICCID as swapped-nibble BCD, padded with F to 10 bytes.
iccidToEfBcd('89014103211118510720'); // => '98101430121181157002'
iccidToEfBcd('895501001283277346'); // => '985510002138723764FF'
efBcdToIccid('98 55 10 00 21 38 72 37 24 F8'); // => '8955010012832773428'

// parseIccid recognises raw EF_ICCID bytes as well as the printed number.
const iccid = parseIccid('98 10 14 30 12 11 81 15 70 02');
iccid.iccid; // => '89014103211118510720'
iccid.fromBcd; // => true
iccid.luhnValid; // => true

parseIccid('8955010012832773420').computedCheckDigit; // => '8'

// A Luhn-valid test ICCID: random digits fill whatever `fill` does not cover.
generateIccid({ prefix: '8955', length: 19, fill: '01001283277342' }).iccid; // => '8955010012832773428'
```

### IMSI

The MNC length (2 or 3 digits) depends on the MCC and cannot be read from the IMSI alone, so `parseImsi` returns both splits. Pass the length when you know it (byte 4 of EF_AD on the card), or pass numbering data (below) to have the likely split marked.

```js
import { parseImsi, encodeEfImsi, decodeEfImsi } from '@idnteq/sim-ids';

parseImsi('310150123456789').interpretations.map((i) => i.mnc); // => ['15', '150']

const imsi = parseImsi('310150123456789', { mncLength: 3 });
imsi.mcc; // => '310'
imsi.interpretations.find((i) => i.preferred).msin; // => '123456789'

// EF_IMSI: length byte, parity/identity nibble, swapped-nibble BCD, 9-byte file.
encodeEfImsi('310150123456789'); // => '083901511032547698'
encodeEfImsi('26201123456'); // => '06292610214365FFFF'
decodeEfImsi('08 39 01 51 10 32 54 76 98').imsi; // => '310150123456789'
decodeEfImsi('08 39 01 51 10 32 54 76 98').parity; // => 'odd'
```

### EID

```js
import { parseEid, isValidEid, eidCheckDigits } from '@idnteq/sim-ids';

isValidEid('89049032123451234512345678901235'); // => true
eidCheckDigits('890490321234512345123456789012'); // => '35'
parseEid('89049032123451234512345678901235').segments;
// => { mii: '89', countryCode: '049', eumId: '032', eumSpecific: '1234512345123456789012', checkDigits: '35' }
```

### IMEI and IMEISV

```js
import { parseImei, isValidImei, buildImei } from '@idnteq/sim-ids';

// The worked example in 3GPP TS 23.003 Annex B: TAC 26053179, SNR 311383, check digit 7.
buildImei('26053179', '311383'); // => '260531793113837'
isValidImei('26-053179-311383-7'); // => true

const imeisv = parseImei('2605317931138301');
imeisv.kind; // => 'imeisv'
imeisv.svn; // => '01'
imeisv.imei; // => '260531793113837'
```

### MSISDN

```js
import { parseMsisdn, isValidMsisdn } from '@idnteq/sim-ids';

isValidMsisdn('+1 (202) 555-0123'); // => true
isValidMsisdn('07700 900123'); // => false
parseMsisdn('+44 7700 900123').e164; // => '+447700900123'
```

### eSIM activation code

```js
import { parseActivationCode, buildActivationCode } from '@idnteq/sim-ids';

const ac = parseActivationCode('LPA:1$SMDP.GSMA.COM$04386-AGYFT-A74Y8-3F815$$1');
ac.smdpAddress; // => 'SMDP.GSMA.COM'
ac.matchingId; // => '04386-AGYFT-A74Y8-3F815'
ac.confirmationCodeRequired; // => true
ac.warnings; // => []

buildActivationCode({ smdpAddress: 'smdp.example.com', matchingId: '04386-AGYFT-A74Y8-3F815' }); // => 'LPA:1$smdp.example.com$04386-AGYFT-A74Y8-3F815'
```

### Swapped-nibble BCD

```js
import { nibbleSwap, digitsToBcdSwap, bcdSwapToDigits } from '@idnteq/sim-ids';

nibbleSwap('1234'); // => '2143'
digitsToBcdSwap('8955010012832773428'); // => '985510002138723724F8'
digitsToBcdSwap('1234', 4); // => '2143FFFF'
bcdSwapToDigits('2143FFFF'); // => '1234'
```

### Detect

```js
import { detectIdentifier } from '@idnteq/sim-ids';

detectIdentifier('8904 9032 1234 5123 4512 3456 7890 1235').kind; // => 'eid'
detectIdentifier('98 10 14 30 12 11 81 15 70 02').kind; // => 'iccid'
detectIdentifier('08 39 01 51 10 32 54 76 98').kind; // => 'imsi'
detectIdentifier('LPA:1$smdp.example.com$04386-AGYFT-A74Y8-3F815').kind; // => 'activation-code'
```

IMEIs are not detected: a 15-digit IMEI and a 15-digit IMSI look the same.

## Numbering data: countries and operators

The package ships no country or operator tables. You need one for:

- the country code of an ICCID or MSISDN, because E.164 country codes are 1 to 3 digits long and where one ends cannot be computed;
- the country and operator of an IMSI;
- which MNC length an MCC uses.

The official lists (ITU-T E.164 and E.212) are published under terms that need the ITU's permission for redistribution, and they change every few weeks, so bring your own. `createNumberingData` from `@idnteq/sim-ids/numbering` builds the lookups from plain tables; pass the result as `{ data }`:

```js
import { parseImsi, parseIccid, parseMsisdn } from '@idnteq/sim-ids';
import { createNumberingData } from '@idnteq/sim-ids/numbering';

const data = createNumberingData({
  asOf: '2026-12-01',
  mcc: [{ mcc: '724', country: 'Brazil', iso: 'BR' }],
  mnc: [{ mcc: '724', mnc: '05', network: 'Claro' }],
  codes: [
    { code: '44', country: 'United Kingdom' },
    { code: '55', country: 'Brazil' },
  ],
});

const br = parseImsi('724050123456789', { data });
br.country; // => 'Brazil'
br.interpretations[0].operator; // => 'Claro'
parseIccid('8955010012832773428', { data }).segments.countryCode; // => '55'
parseMsisdn('+44 7700 900123', { data }).nationalNumber; // => '7700900123'
```

Or implement the `NumberingData` interface over a store you already have. Without data the parsers still do everything else and say in `notes` what they left out.

## Entry points

| Import | Contents |
|---|---|
| `@idnteq/sim-ids` | every parser, validator and builder above, the `NumberingData` interface |
| `@idnteq/sim-ids/numbering` | `createNumberingData` |

The package is ESM only, marked `"sideEffects": false`, so bundlers drop what you do not import.

## Specifications

- ITU-T E.118: ICCID. ISO/IEC 7812-1: MII and the Luhn check digit (Annex B).
- ITU-T E.212: MCC and MNC. 3GPP TS 23.003 §2.2: IMSI structure.
- ITU-T E.164 and 3GPP TS 23.003 §3.3: MSISDN.
- 3GPP TS 23.003 §6.2 and Annex B: IMEI, IMEISV and the IMEI check digit.
- GSMA SGP.29 §10 (also SGP.02, SGP.22): EID and its ISO/IEC 7064 MOD 97-10 check digits.
- GSMA SGP.22 §4.1 (v2.x and v3.1): activation code.
- ETSI TS 102 221 §13.2: EF_ICCID. 3GPP TS 31.102 §4.2.2: EF_IMSI, §4.2.18: EF_AD. 3GPP TS 24.008 §10.5.1.4: the identity nibble.

The tests use the specifications' own examples where they have one, and cite the section.

## Online tools

The free SIM tools at simprobe.com use the same code and run in the browser: [ICCID parser](https://simprobe.com/tools/iccid-parser/), [IMSI parser](https://simprobe.com/tools/imsi-parser/), [EID parser](https://simprobe.com/tools/eid-parser/) and [activation code decoder](https://simprobe.com/tools/activation-code-decoder/).

## Licence

MIT © IDNTEQ
