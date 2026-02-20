import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Page,
  IndexTable,
  Text,
  Badge,
  BlockStack,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { graphqlWithRetry } from "../lib/graphql-client";

const PRODUCTS_QUERY = `#graphql
  query getProducts($first: Int!, $after: String) {
    products(first: $first, after: $after) {
      edges {
        node {
          id
          title
          status
          variants(first: 5) {
            edges {
              node {
                id
                title
                price
              }
            }
          }
        }
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        endCursor
        startCursor
      }
    }
  }
`;

interface ProductsData {
  products: {
    edges: Array<{
      node: {
        id: string;
        title: string;
        status: string;
        variants: {
          edges: Array<{
            node: {
              id: string;
              title: string;
              price: string;
            };
          }>;
        };
      };
    }>;
    pageInfo: {
      hasNextPage: boolean;
      hasPreviousPage: boolean;
      endCursor: string | null;
      startCursor: string | null;
    };
  };
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor") ?? undefined;

  const data = await graphqlWithRetry<ProductsData>(admin, PRODUCTS_QUERY, {
    variables: { first: 50, after: cursor },
  });

  const products = data.products.edges.map((edge) => ({
    id: edge.node.id,
    title: edge.node.title,
    status: edge.node.status,
    variantCount: edge.node.variants.edges.length,
    price: edge.node.variants.edges[0]?.node.price ?? "—",
  }));

  return json({
    products,
    pageInfo: data.products.pageInfo,
  });
};

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "ACTIVE":
      return <Badge tone="success">Active</Badge>;
    case "DRAFT":
      return <Badge>Draft</Badge>;
    case "ARCHIVED":
      return <Badge tone="info">Archived</Badge>;
    default:
      return <Badge>{status}</Badge>;
  }
}

export default function ProductsPage() {
  const { products, pageInfo } = useLoaderData<typeof loader>();

  const rowMarkup = products.map((product, index) => (
    <IndexTable.Row id={product.id} key={product.id} position={index}>
      <IndexTable.Cell>
        <Text variant="bodyMd" fontWeight="bold" as="span">
          {product.title}
        </Text>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <StatusBadge status={product.status} />
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" numeric>
          {product.variantCount}
        </Text>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" numeric>
          {product.price}
        </Text>
      </IndexTable.Cell>
    </IndexTable.Row>
  ));

  return (
    <Page
      title="Products"
      pagination={{
        hasNext: pageInfo.hasNextPage,
        hasPrevious: pageInfo.hasPreviousPage,
        onNext: () => {
          if (pageInfo.endCursor) {
            window.location.search = `?cursor=${pageInfo.endCursor}`;
          }
        },
      }}
    >
      <TitleBar title="Products" />
      <BlockStack gap="500">
        <IndexTable
          resourceName={{ singular: "product", plural: "products" }}
          itemCount={products.length}
          headings={[
            { title: "Product" },
            { title: "Status" },
            { title: "Variants" },
            { title: "Price" },
          ]}
          selectable={false}
        >
          {rowMarkup}
        </IndexTable>
      </BlockStack>
    </Page>
  );
}
