import axios, { AxiosError } from 'axios';
import api from '../api/client';

let routes = {};
let calls = [];
let unexpected = [];

/** An answer with a status, e.g. reply(400, { detail: "..." }). A plain value means status 200. */
export const reply = (status, data) => ({ isReply: true, status, data });

/** A promise to finish later: const answer = later(); ... answer.resolve(value). */
export const later = () => Promise.withResolvers();

async function adapter(config) {
  const { pathname } = new URL(config.url, 'http://fake.test');
  const name = `${config.method.toUpperCase()} ${pathname}`;
  const call = {
    name,
    params: config.params,
    body: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
    token: config.headers.Authorization,
  };
  calls.push(call);
  if (!(name in routes)) unexpected.push(name);

  const route = name in routes ? routes[name] : reply(501);
  const answer = await (typeof route === 'function' ? route(call) : route);
  const { status, data } = answer?.isReply ? answer : reply(200, answer);
  const response = { status, data, headers: {}, config, request: {} };
  if (status >= 400) throw new AxiosError(`Status ${status}`, AxiosError.ERR_BAD_REQUEST, config, {}, response);
  return response;
}

// Replaces the network for every request of the app, so a test can never reach a server.
axios.defaults.adapter = adapter;
api.defaults.adapter = adapter;

/**
 * Sets the server's answers by "METHOD /path": a value, reply(status, data), or a function of the request.
 * A request without an answer fails the test.
 */
export function fakeApi(answers) {
  routes = { ...routes, ...answers };
}

/** The requests sent so far, all or only those with this "METHOD /path". */
export const requests = (name) => calls.filter((c) => !name || c.name === name);

export const unexpectedRequests = () => unexpected;

export function resetFakeApi() {
  routes = {};
  calls = [];
  unexpected = [];
}
