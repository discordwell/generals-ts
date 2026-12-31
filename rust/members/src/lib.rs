//! `#[members] impl PhysicsBehavior { pub fn update(w: &mut W, this: Mine<PhysicsBehavior>) -> SleepTime { ... } }`
//!
//! The struct of a class that many areas look into stands in the crate `object`, and what the class does in the crate of its area. Rust allows an `impl` only beside its struct, so this attribute makes a trait of the
//! functions and implements it: whoever has `use moving::*` calls `PhysicsBehavior::update(w, this)`, as if they stood there. All of them are public. A second block for the same class in one file has a name of its own:
//! `#[members(Collisions)]`.

use proc_macro::{Delimiter, Group, Ident, Punct, Spacing, Span, TokenStream, TokenTree};

#[proc_macro_attribute]
pub fn members(name: TokenStream, item: TokenStream) -> TokenStream {
    let mut before: Vec<TokenTree> = item.into_iter().collect();
    let body = match before.pop() {
        Some(TokenTree::Group(body)) if body.delimiter() == Delimiter::Brace => body,
        _ => return error("#[members] is for an `impl` block"),
    };
    let Some(at) = before.iter().position(|token| token.to_string() == "impl") else { return error("#[members] is for an `impl` block") };
    let class: Vec<TokenTree> = before[at + 1..].to_vec();
    let own = name.to_string();
    let name = format!("{}{}", class.iter().map(ToString::to_string).collect::<String>(), if own.is_empty() { "Members" } else { &own });
    let trait_name = TokenTree::Ident(Ident::new(&name, Span::call_site()));

    let (mut declared, mut defined) = (TokenStream::new(), TokenStream::new());
    let mut tokens = body.stream().into_iter().peekable();
    while tokens.peek().is_some() {
        // What a trait says of it, and what only the implementation has: the body, or the value of a constant.
        let (mut signature, mut rest) = (Vec::new(), Vec::new());
        let mut is_function = false;
        for token in tokens.by_ref() {
            let word = token.to_string();
            is_function |= word == "fn";
            let is_end = word == ";" || is_function && matches!(&token, TokenTree::Group(body) if body.delimiter() == Delimiter::Brace);
            if is_end || !rest.is_empty() || !is_function && word == "=" {
                rest.push(token)
            } else {
                signature.push(token)
            }
            if is_end {
                break;
            }
        }
        let signature = without_visibility(signature);
        declared.extend(declaration(&signature));
        declared.extend([TokenTree::Punct(Punct::new(';', Spacing::Alone))]);
        defined.extend(signature);
        defined.extend(rest)
    }
    let allow = "#[allow(clippy::missing_safety_doc)] pub trait".parse::<TokenStream>().unwrap_or_default();
    let mut all = allow;
    all.extend([trait_name.clone(), TokenTree::Group(Group::new(Delimiter::Brace, declared))]);
    all.extend(before[..=at].iter().cloned());
    all.extend([trait_name, TokenTree::Ident(Ident::new("for", Span::call_site()))]);
    all.extend(class);
    all.extend([TokenTree::Group(Group::new(Delimiter::Brace, defined))]);
    all
}

/// All are public.
fn without_visibility(signature: Vec<TokenTree>) -> Vec<TokenTree> {
    let mut tokens = signature.into_iter().peekable();
    let mut out = Vec::new();
    while let Some(token) = tokens.next() {
        if token.to_string() != "pub" {
            out.push(token)
        } else if matches!(tokens.peek(), Some(TokenTree::Group(group)) if group.delimiter() == Delimiter::Parenthesis) {
            tokens.next();
        }
    }
    out
}

/// The signature as a trait has it: no attributes but the words about it, and no patterns, only names.
fn declaration(signature: &[TokenTree]) -> TokenStream {
    let mut out = TokenStream::new();
    let mut tokens = signature.iter().peekable();
    while let Some(token) = tokens.next() {
        match token {
            TokenTree::Punct(hash) if hash.as_char() == '#' => {
                if let Some(TokenTree::Group(words)) = tokens.next()
                    && words.to_string().contains("doc")
                {
                    out.extend([token.clone(), TokenTree::Group(words.clone())])
                }
            }
            TokenTree::Group(arguments) if arguments.delimiter() == Delimiter::Parenthesis => {
                let inner = arguments.stream().into_iter().filter(|token| token.to_string() != "mut" || !is_binding(arguments, token)).collect();
                out.extend([TokenTree::Group(Group::new(Delimiter::Parenthesis, inner))]);
                // What the function gives stands as it is.
                out.extend(tokens.by_ref().cloned())
            }
            _ => out.extend([token.clone()]),
        }
    }
    out
}

/// Is this `mut` that of `mut name: Type`, and not that of `&mut Type`? It stands at the beginning or behind a comma.
fn is_binding(arguments: &Group, token: &TokenTree) -> bool {
    let at = token.span().start();
    let mut last: Option<TokenTree> = None;
    for it in arguments.stream() {
        let start = it.span().start();
        if start.line() == at.line() && start.column() == at.column() {
            return last.is_none_or(|last| last.to_string() == ",");
        }
        last = Some(it)
    }
    false
}

fn error(words: &str) -> TokenStream {
    format!("compile_error!({words:?});").parse().unwrap_or_default()
}
