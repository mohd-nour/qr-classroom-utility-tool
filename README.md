<img src="docs/hero.webp" alt="A blue lecture hall filling up. A QR code is on the left, students climb the steps to their seats with their names above them, and a student's phone says You're in, Emma">

# QR Classroom

Students scan one code and walk into a lecture hall that grows as the class arrives. The same scan counts them as here and lets them vote.

**[Try it in your browser](https://mohd-nour.github.io/qr-classroom-utility-tool/)** with a pretend class and a pretend phone.

## How it works

1. **The teacher pastes the class list** and opens the class on the projector.
2. **Students scan the code** and pick their name the first time. After that, their phone is remembered and one scan is enough.
3. **Each student walks in and takes a seat.** The hall adds rows as people arrive. A selfie can choose the hair, glasses and top of their figure. The photo is read on the phone and never leaves it.
4. **The teacher takes the class photo.** Everyone in it is here, and whoever is missing is listed beside it.

<img src="docs/photo.webp" alt="The finished class photo, with 25 of 26 here and one student listed as away">

Attendance is kept for every class and can be saved as a spreadsheet. Each class picks the colour of its hall.

## No phones in class?

Switch the class from **QR code** to **Link**. Students open one short link on their laptops and type the six letters on the teacher's screen. The link stays the same for every class, so it can be sent once. The letters change, so the link alone counts nobody as here.

If a student has no device at all, the teacher taps their name on the class list.

## Ask the class

<img src="docs/vote.webp" alt="Students hold up cards with their answers. The panel counts each answer and lists who has not answered yet, and a student's phone shows the same question">

The code has already let everyone in, so a question appears on every phone and laptop at once. Students hold up a card with their answer, and the teacher sees who has not answered yet. Answers can change until the teacher shows the right one.

For a **secret vote**, the cards show a question mark, and the count for each answer appears only at the end. Nobody can see who chose what, including the teacher, and it is never saved.

## Scanning for a friend

- The code changes every 8 seconds, and each one works for 32 seconds. A photo of it sent to a friend soon stops working.
- A code that is typed changes every 30 seconds and works for 90, so there is time to type it.
- A device holds one name in each class, and a name belongs to one device.
- **Spot check** dims the hall and lights up to three people at random, so the teacher can look up and say hello.
- A student who scans too late waits for the teacher to let them in.

## Made for a bad connection

The 3D hall is drawn only on the teacher's screen. A student's phone loads one page of about 13 KB, with no 3D and no fonts to download. If the signal drops, the phone keeps the answer and sends it when the signal returns.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer. There is nothing to install and no database.

```
node server.js
```

Open `http://localhost:4200` on the computer connected to the projector. Phones and laptops on the same Wi-Fi can join.

| Setting | What it does |
|---|---|
| `PORT` | The port to use, `4200` if not set |
| `DATA_DIR` | Where the classes are kept, `data` if not set |
| `PUBLIC_URL` | The address students should open, for example `https://class.example.com` |

Run the tests:

```
node --test
```

## Under the hood

| File | What it does |
|---|---|
| [`server.js`](server.js) | Serves the pages, saves each class in a small file and keeps every screen up to date |
| [`web/room.js`](web/room.js) | The rules: codes, names, votes and attendance |
| [`web/hall.js`](web/hall.js) | The lecture hall and how it grows |
| [`web/people.js`](web/people.js) | The students, their hair and their clothes |
| [`web/wall.js`](web/wall.js) | Who walks, sits, votes and cheers, and the class photo |
| [`web/app.js`](web/app.js) | The teacher's buttons and lists |
| [`web/student.js`](web/student.js) | The student's page and the selfie |
| [`web/demo.js`](web/demo.js) | The pretend class, using the same rules without a server |

## History

This began as a final-year university project by Mohamad Abdallah and Nour El Arab: a website for teachers and an app for students, joined by a QR code. The original code is in the [earlier commits](../../tree/831e395).

| Original university project | Remaster |
|:---:|:---:|
| <img src="docs/original.webp" alt="The original attendance page, with a QR code at the top and a grey smiley face for each student"> | <img src="docs/hero.webp" alt="The remaster, with the code beside a lecture hall full of students"> |

The remaster keeps the big code, the names appearing as people arrive, and the smiley face.

## Credits

The 3D uses [three.js](https://threejs.org), under the [MIT License](web/vendor/three-LICENSE.txt), and the code is drawn with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator). The typeface is [Gabarito](https://fonts.google.com/specimen/Gabarito), under the [SIL Open Font License](web/fonts/OFL.txt).
