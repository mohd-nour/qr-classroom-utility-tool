<img src="docs/hero.webp" alt="A blue lecture hall filling up. A QR code is on the left, students climb the steps to their seats with their names above them, and a student's phone says You're in, Emma">

# QR Classroom

Students scan one code and walk into a lecture hall that grows as the class arrives. The same scan counts them as here and lets them vote.

**[Try it in your browser](https://mohd-nour.github.io/qr-classroom-utility-tool/)** with a pretend class and a pretend phone.

## How it works

1. **The teacher pastes the class list** and starts the class on the projector. There is no account to make.
2. **Students scan the code** and pick their name.
3. **Each student walks in and takes a seat.** The hall adds rows as people arrive. Everyone has a face of their own, and can change its eyes, eyebrows, nose, mouth and shape. A selfie can choose the hair, glasses and top. The photo is read on the phone and never leaves it.
4. **The teacher takes the class photo.** Everyone in it is here, and whoever is missing is listed beside it.

<img src="docs/photo.webp" alt="The finished class photo, with 25 of 26 here and one student listed as away">

The photo and the attendance can be saved to the teacher's computer, and the attendance opens in Excel. Nothing else is kept. The class lives in the teacher's browser tab, and it is gone when the class is finished or the tab is closed. Reloading the tab carries on where it was.

## No phones in class?

Switch the class from **QR code** to **Link**. Students open a short link on their laptops and type the six characters on the teacher's screen. Each class has a link of its own. The characters change, so the link alone counts nobody as here.

If a student has no device at all, the teacher taps their name on the class list. A name that is missing from the list can be added there too.

## Ask the class

<img src="docs/vote.webp" alt="Students hold up cards with a question mark. The panel lists who has not answered yet, and a student's phone shows the same question">

The code has already let everyone in, so a question appears on every phone and laptop at once. Students who have answered hold up a card with a question mark, and the teacher sees who has not answered yet. Nobody sees a letter or a count, so nobody copies the crowd. When the teacher shows the answer, the cards turn over and the counts appear.

For a **secret vote**, only the counts appear at the end. The cards never turn over, and the teacher's screen never shows who chose what.

## Scanning for a friend

- The code changes every 8 seconds, and each one works for 32 seconds. A photo of it sent to a friend soon stops working.
- A code that is typed changes every 30 seconds and works for 90, so there is time to type it.
- A device holds one name, and a name belongs to one device.
- **Spot check** dims the hall and lights up to three people at random, so the teacher can look up and say hello.
- A student who scans too late waits for the teacher to let them in.

## Made for a bad connection

The hall is drawn only on the teacher's screen. A student's phone loads one page of about 15 KB, with a flat drawing of their figure, and can join and vote straight away. The same figure in 3D arrives afterwards, about 160 KB, and is kept for next time. A phone that is saving data or on a very slow connection stays with the drawing. If the signal drops, the phone keeps the answer and sends it when the signal returns.

## Run it

On your own computer, you need [Node.js](https://nodejs.org) 20 or newer. There is nothing to install and no database.

```
node server.js
```

Open `http://localhost:4200` on the computer connected to the projector. Phones and laptops on the same network can join. Set `PORT` to use another port.

To put it online, where devices on any network can join, use a [Cloudflare](https://workers.cloudflare.com) account:

```
npx wrangler deploy
```

Run the tests:

```
node --test
```

## Under the hood

| File | What it does |
|---|---|
| [`relay.js`](relay.js) | Passes messages between the teacher's tab and the students' devices, and keeps nothing |
| [`server.js`](server.js) and [`worker.js`](worker.js) | Run the relay on your own computer, or on Cloudflare |
| [`web/live.js`](web/live.js) | Holds the class in the teacher's tab |
| [`web/room.js`](web/room.js) | The rules: codes, names, votes and attendance |
| [`web/hall.js`](web/hall.js) | The lecture hall and how it grows |
| [`web/people.js`](web/people.js) | The people in the hall, their hair and their clothes |
| [`web/wall.js`](web/wall.js) | Who walks, sits, votes and cheers, and the class photo |
| [`web/app.js`](web/app.js) | The teacher's buttons and lists |
| [`web/face.js`](web/face.js) | Every eye, eyebrow, mouth and head shape |
| [`web/me.js`](web/me.js) | The student's own figure in 3D |
| [`web/student.js`](web/student.js) | The student's page and the selfie |
| [`web/demo.js`](web/demo.js) | The pretend class, using the same rules with nothing behind it |

## History

This began as a final-year university project by Mohamad Abdallah and Nour El Arab: a website for teachers and an app for students, joined by a QR code. The original code is in the [earlier commits](../../tree/831e395).

| Original university project | Remaster |
|:---:|:---:|
| <img src="docs/original.webp" alt="The original attendance page, with a QR code at the top and a grey smiley face for each student"> | <img src="docs/hero.webp" alt="The remaster, with the code beside a lecture hall full of students"> |

The remaster keeps the big code, the names appearing as people arrive, and the smiley face.

## Credits

The 3D uses [three.js](https://threejs.org), under the [MIT License](web/vendor/three-LICENSE.txt), and the code is drawn with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator). The typeface is [Gabarito](https://fonts.google.com/specimen/Gabarito), under the [SIL Open Font License](web/fonts/OFL.txt).
