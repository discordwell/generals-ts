use std::fmt;

/// What the C++ throws: the name of its constant, or an INIException, which has a text and the error inside the block.
#[derive(Debug, PartialEq)]
pub struct Error {
    pub name: &'static str,
    pub what: String,
    pub cause: Option<Box<Error>>,
}
pub type Result<T> = std::result::Result<T, Box<Error>>;

/// `name` is one of ERROR_BUG, INI_INVALID_PARAMS, INI_INVALID_NAME_LIST, INI_INVALID_DATA, INI_MISSING_END_TOKEN, INI_UNKNOWN_TOKEN and INI_UNKNOWN_ERROR.
#[cold]
pub fn error<T>(name: &'static str, what: impl Into<String>) -> Result<T> {
    Err(Box::new(Error { name, what: what.into(), cause: None }))
}

impl Error {
    /// The INIException around this one.
    #[cold]
    pub fn inside(self: Box<Self>, what: String) -> Box<Error> {
        Box::new(Error { name: "INIException", what, cause: Some(self) })
    }
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}: {}", self.name, self.what)?;
        self.cause.as_ref().map_or(Ok(()), |cause| cause.fmt(f))
    }
}
impl std::error::Error for Error {}
