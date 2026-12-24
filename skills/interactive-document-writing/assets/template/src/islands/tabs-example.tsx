import { Tabs } from "@kobalte/core/tabs";
import { createSignal, For } from "solid-js";
import { TabList } from "./tab-list";

/**
 * A small module-level switch. Panels share one grid cell, so the module keeps
 * the height of its tallest panel and nothing below it moves.
 */
export function TabsExample(props: { label: string; tabs: { name: string; text: string; }[]; }) {
  const [selected, setSelected] = createSignal(props.tabs[0]!.name);
  return (
    <figure>
      <Tabs value={selected()} onChange={setSelected}>
        <TabList
          label={props.label}
          names={props.tabs.map((tab) => tab.name)}
          selected={selected()}
        />
        <div class="panels">
          <For each={props.tabs}>
            {(tab) => (
              <Tabs.Content forceMount class="panel" value={tab.name}>{tab.text}</Tabs.Content>
            )}
          </For>
        </div>
      </Tabs>
    </figure>
  );
}
