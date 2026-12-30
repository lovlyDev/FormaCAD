import {expect, it} from "vitest";
import {eventTopics} from "./usePluginEvents";

it("emits only changed subscriptions within one opening", () => {
  const snapshot = {opening:"a",revision:"abc",selection:"[]"};
  expect(eventTopics(null,snapshot)).toEqual(["project-opened"]);
  expect(eventTopics(snapshot,snapshot)).toEqual([]);
  expect(eventTopics(snapshot,{...snapshot,opening:"b"})).toEqual(["project-opened"]);
  expect(eventTopics(snapshot,{...snapshot,revision:"def",selection:"[1]"})).toEqual(["revision-changed","selection-changed"]);
});
