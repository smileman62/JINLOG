"use client";

import * as runtime from "react/jsx-runtime";
import { mdxComponents } from "@/components/blog/mdx-components";

const mdxComponentCache = new Map<
  string,
  React.ComponentType<{ components?: Record<string, React.ComponentType> }>
>();

function getMDXComponent(code: string) {
  let Component = mdxComponentCache.get(code);
  if (!Component) {
    Component = (
      new Function(code)({ ...runtime }) as {
        default: React.ComponentType<{
          components?: Record<string, React.ComponentType>;
        }>;
      }
    ).default;
    mdxComponentCache.set(code, Component);
  }
  return Component;
}

type MDXContentProps = {
  code: string;
};

export function MDXContent({ code }: MDXContentProps) {
  const Component = getMDXComponent(code);
  return <Component components={mdxComponents} />;
}
