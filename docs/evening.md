# An evening for many: our side of it

A match of sixty-four needs four machines: two [relays](relay.md), which have the page and the room, and two that [play the match for all](hosted.md). Of each kind the second one stands by. [tools/evening-side.ts](../tools/evening-side.ts) makes them ready with one command, looks after them until all is over, and takes everything away again. For [an evening at home](hosting.md) nobody needs any of this.

## Before

What you need:

- **Four machines with Linux, of whatever firm**, which you can reach by `ssh NAME` without a password, and on which nothing else runs. Each has 5 GB free on its disk. The relays need 2 processors and 4 GB of memory, and the two that play 8 processors of their own ("dedicated"), as quick as can be had, and 8 GB. [What a machine is worth](#what-a-machine-is-worth) the command says itself.
- **Rent them when everything else stands ready**, and not hours before: from the command to `ready` it takes some minutes. They go back behind `wipe`.
- **Debian and Ubuntu will do as they are when they have just been rented** (tried: Debian 12 and 13, Ubuntu 22.04 and 24.04), for root or for a user with sudo who is asked for no password. What is missing there is installed from their own packages: git, curl, procps, iproute2, zstd. Node 24 is brought when there is none, and goes with `wipe`. Where nothing may be installed it says what is missing. The program that plays has all in it that it needs, so the Linux of those two may be older than the one on which it was built.
- `NAME` is whatever ssh takes, such as `root@ADDRESS`. Where a machine needs a port, a key or an address of IPv6 write all of them into a file as `~/.ssh/config` is one, and name it with `--ssh FILE`. Sign in once yourself before, so that ssh knows the machine.
- **The firewall** lets ssh in, and on the relays ports 80 and 443 as well. Nothing else has to be open. The two that play may have an address of IPv6 alone. The relays need one of IPv4, since not every guest has the other kind, and one of IPv6 beside it where a machine that plays has nothing else, with both behind the name.
- **A name for each relay**, such as `a.example.org` and `b.example.org`, which leads to the address of that machine. With `--https` it gets a certificate from Let's Encrypt and [Caddy](https://caddyserver.com) before it, out of the packages of the system: Debian has it from 12 on, and Ubuntu from 24.04 on. What it has got is kept in `build/evening-side/certificates` for the next time, since there are only a few each week for one name.
- Or **an address with HTTPS that is there already**, by a web server, a tunnel or whoever rents them to you: without `--https`. It leads to port 8080 there and says in `x-forwarded-for` who comes.
- The address of the first relay is that of the evening, which the guests get. A name of your own is best, since it can be led to the second relay within a minute.
- **For the two that play no address is needed**, and it is better so: they [call the relays](hosted.md) and open nothing, and no relay has a key for them. They find each other over the computer on which this program runs. When they do have addresses, which lead to port 8100, they stand behind the names as with the relays, `M1=https://C M2=https://D`.
  The one that stands by plays [matches of more than eight beside the large one](multiplayer.md#beside-a-large-match) too, for those who are out of it, with what it has left over.
- **With `--pages` a fifth machine with the game and Chromium**, for two pages that try the evening before anybody comes. It can be the one on which you sit. Without it eight programs do so from this computer, which need neither, and no browser has tried it.
- **The program that plays, built**, once for a commit: `node tools/machine.ts pack FOLDER`, on a machine like the four, with Rust and with the game in `FOLDER`. It lies in `build/machine` then.

```
node tools/evening-side.ts up R1=https://A R2=https://B M1 M2 --https
```

`R1` to `M2` are the names for ssh. After some minutes it says `ready`, or what is not, a sentence for each. By then the page was made on both relays, each of the four has found the others, and eight programs or two pages have played a short match by the address of the evening, with the second machine beside it. Where the machines end at a certain time say it with `--until 2027-01-16T03:00Z`: then the page beside the host counts the last hours.

It says **the link for the host**, and for nobody else: with `#pass=` and a word behind it. Only his rooms get [a machine that plays](hosted.md). He opens it once, before he makes the room, and the word is gone from his address at once. The links that he gives away have it not.

It says two addresses more: **the page for whoever sits beside the host**, by each of the two relays. They have a secret in them.

With `--lead COMMAND` it can lead the name of the evening to the second relay by itself, when nobody has got to the first one for a minute: the command gets the name of that machine as its last word, and does what you would do by hand. Without it nobody touches the name, and the page beside the host has a new link for whoever comes then.

On a relay nothing private lies but what was made for this evening: the repository, the page that was made of it, the host's word, and when there are two relays a key with which they know each other. A relay that runs there all year [as a service](relay.md) stops for the evening, unless somebody plays there, and starts again with `wipe`. Where there is no second relay or machine a `-` stands in its place, and it says that it is not ready for that.

The same command once more leaves alone what runs already. What is of another commit by now, or was started with other words, is put there anew, but not while somebody plays there: then it says so and touches nothing. With `--anew` it does not ask, and throws out whoever plays.

## What a machine is worth

`up` says it first of all of each machine, and `node tools/evening-side.ts worth NAME` of any other, before it is one of the four:

```
M1: AMD EPYC ..., 8 at 4.3 GHz, 32 MB cache; 33 GB; Debian GNU/Linux 13 (trixie)
  0.0 % of its processors are taken away from it when all of them work. Its line bears 941 Mbit/s, and 212 at least from it to here
  One thread is 1.02 times as quick as one of ours with 4.3 GHz. The fullest minutes of a match of sixty-four take 98 % of its time with sixty steps a second, and 65 with thirty
  YES, it can be the one that plays
```

- **What is taken away** is what Linux calls "steal": whoever rents the machine out has given the same processors to others too. A match makes sixty steps a second, all threads do each of them together, some thirty parts of it, and each part waits for the last one. So it stands still where a single processor is gone for some milliseconds. More than 2 % is a NO.
- **How quick it is** it finds out with a battle of 10,000 units between 64 armies, on one thread and on all (`host curve` in rust/host). That is as much as the fullest minutes of a match of sixty-four hard computers. Where sixty steps a second are too many a match goes on as fast with thirty. It is a NO where those fill more than 90 % of the time. A processor with 4.3 GHz of which nothing is taken away comes to some 65 to 75 %. The clock alone says little: one rented machine that gave 4.2 GHz, with 3 to 8 % taken away, was not half as quick, probably since somebody else worked on the other half of each of its processors, of which nobody is told.
- It takes a minute, or two where it is slow, in which all its processors work, so it is not for a machine on which somebody plays. It refuses one that is among the four.

## The page beside the host

One colour and one sentence.

| Colour | Means | For example |
|---|---|---|
| Green | There is nothing to do | All is well. 61 of 64 are here. |
| Orange | Something is wrong and is being mended. There is nothing to do | The first machine is gone. The match goes on with the other one. We are starting it again. |
| Red | You have to do something, and the sentence says what | The clock of the evening's machines runs out, or nobody can play |
| Grey | Nothing is heard from our side. The match does not need it | |

When new guests need another link, or when everything has to be started again, there is a button for it. The page asks the second relay when the first one is dead.

## While it goes on

The program that looks runs on the computer on which you have given the command, also when its window is closed. `node tools/evening-side.ts look` says what it sees and the last twenty lines of its log, `build/evening-side/log`, which is written for whoever reads it the next morning: one line for each thing that went wrong, when it is over, and one for each match. There are no names in it. When the computer itself has started again `node tools/evening-side.ts stay` goes on looking. The evening runs without it, and only nobody mends anything.

It looks at each machine from within, each second, and from outside, every three seconds. It mends by itself, one thing at a time:

| What | What it does |
|---|---|
| A program has ended | On its machine something starts it again within a second. When that is gone too it is started from here. A match and a room lie on the disk and go on |
| A program runs and does not answer, for 20 seconds | It is ended, and starts again: but only when nobody hears anything of it any more, so nobody is thrown out |
| A disk is almost full | Our own old logs and older matches there are deleted |
| A machine is there again on which nothing runs | It starts what belongs there. When the other one that plays has gone on alone meanwhile, and is gone now too, the match goes on from where that one was some ten seconds before its end: the computer that watches has it |
| A machine or its line is gone | Nothing. The second one has taken over by itself, and when the line is there again so is the first one. One that is gone for good you [replace](#a-machine-is-gone-for-good) |
| The address of the evening leads nowhere, for a minute | With `--lead` it is led to the second relay |

It never does what throws somebody out of a match. That is left to the red page and its button. It makes no machine, pays for none, and writes to nobody.

## A machine is gone for good

One command puts another machine in its place, with Linux and by `ssh` as the others:

```
node tools/evening-side.ts replace M1 M3                 # where the machines that play call the relays
node tools/evening-side.ts replace M1 M3=https://E       # where they have addresses: each relay starts again once, and everybody is back after some seconds
node tools/evening-side.ts replace R1 R3                 # a relay, when the address of R1 leads to R3: the pages that are open look for it there
```

- **Its other half still runs:** the new one stands by for it from then on, and nobody who plays notices anything.
- **Both are gone:** the match goes on at the new one, as it was some ten seconds before the last one died. For that the computer that watches has all orders and the newest state in `build/evening-side/kept`, and the rooms of both relays. A match whose machines are gone waits for 20 minutes, and everybody reads "The game server is down. Your match is saved,
  and goes on when the server is back." Most of these minutes go into renting a machine. The copying takes one or two.
- **Nothing of a match goes to a relay by that.** What is kept has the names that people have called themselves and the words with which their pages come in. Only your user can read it, and `wipe` deletes it. Of a match that is over nothing stays there.

## After it

```
node tools/evening-side.ts wipe
```

fetches the orders of the last ten matches into `build/evening-side/past`, without names, for whoever wants to [see them again](hosted.md#the-last-ten-matches), ends everything, deletes it, and looks whether something is left, also on machines that were [replaced](#a-machine-is-gone-for-good). Then the machines can go. Of one that cannot be reached it says that it is not wiped, and the others are wiped all the same. When it is there again say `wipe` once more. When it never will be delete `build/evening-side/evening.json`. The next evening has new secrets in any case.

## What does not stand twice

- What has taken over stands alone until the other one is there again. When that is gone for good [another one](#a-machine-is-gone-for-good) has to take its place.
- This program itself. When its computer ends nobody mends anything until somebody starts it again.

## Try it, and break it

[tools/evening.ts](../tools/evening.ts) rehearses a whole evening, with guests over bad lines who leave and come again, and judges it. It goes to the one that stands with `--rooms https://A,https://B`, the addresses of the two relays.

[tools/side/lab.ts](../tools/side/lab.ts) makes six small machines out of one that has Docker, and [tools/side/breaks.ts](../tools/side/breaks.ts) breaks one thing after the other there, while two pages play:

```
node tools/side/lab.ts up FOLDER && node tools/side/lab.ts side up && node tools/side/breaks.ts --out build/breaks.md
node tools/side/lab.ts down
```

`node tools/side/lab.ts bare` makes four more behind `up`, with Debian 13 and Ubuntu 24.04 as somebody rents them, a firewall before each, one that only IPv6 leads to, and a server that gives certificates. `node tools/side/lab.ts side up --bare` makes the evening there.
