export interface DevEvent {
  title: string;
  image: string;
  slug: string;
  location: string;
  date: string;
  time: string;
}

export const events: DevEvent[] = [
  {
    title: "FOSDEM 2027",
    image: "/images/event1.png",
    slug: "fosdem-2027",
    location: "Brussels, Belgium",
    date: "February 6-7, 2027",
    time: "9:00 AM CET",
  },
  {
    title: "Google I/O 2027",
    image: "/images/event2.png",
    slug: "google-io-2027",
    location: "Mountain View, CA",
    date: "May 18, 2027",
    time: "10:00 AM PDT",
  },
  {
    title: "React Summit 2027",
    image: "/images/event3.png",
    slug: "react-summit-2027",
    location: "Amsterdam, Netherlands",
    date: "June 11, 2027",
    time: "9:30 AM CEST",
  },
  {
    title: "HackMIT 2027",
    image: "/images/event4.png",
    slug: "hackmit-2027",
    location: "Cambridge, MA",
    date: "September 18, 2027",
    time: "9:00 AM EDT",
  },
  {
    title: "GitHub Universe 2027",
    image: "/images/event5.png",
    slug: "github-universe-2027",
    location: "San Francisco, CA",
    date: "October 27, 2027",
    time: "9:00 AM PDT",
  },
  {
    title: "AWS re:Invent 2027",
    image: "/images/event6.png",
    slug: "aws-reinvent-2027",
    location: "Las Vegas, NV",
    date: "November 29, 2027",
    time: "8:30 AM PST",
  },
];
